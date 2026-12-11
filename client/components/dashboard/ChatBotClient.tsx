"use client"

import { ChatMarkdown } from "@/components/dashboard/ChatMarkdown"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Message, MessageContent } from "@/components/ui/message"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { API_BASE_URL, type ApiErrorResponse } from "@/lib/api-client"
import type { UserRole } from "@/lib/permissions"
import { Bot, Loader2, Send, Sparkles, Trash2, User } from "lucide-react"
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react"

export type ChatRole = "user" | "assistant"

export interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  createdAt: string
}

// প্রারম্ভিক স্বাগত বার্তা ও দ্রুত পরীক্ষার জন্য কিছু নমুনা প্রশ্ন
const INITIAL_MESSAGE: ChatMessage = {
  id: "welcome-message",
  role: "assistant",
  content:
    "Hello! I am the RailSheba AI Assistant. Ask me about train schedules, seat availability, fares, or your bookings.",
  createdAt: "Now",
}

const PASSENGER_SAMPLE_PROMPTS: readonly string[] = [
  "What is my latest booking confirmation and transaction ID?",
  "Do you have a refund policy?",
  "Are there trains between midnight and 6 AM?",
]

const STAFF_SAMPLE_PROMPTS: readonly string[] = [
  "What is the last payment transaction ID?",
  "Show the last 3 payment transactions",
  "Do you have a refund policy?",
]

function getSamplePromptsForRole(role: UserRole): readonly string[] {
  return role === "admin" || role === "operator"
    ? STAFF_SAMPLE_PROMPTS
    : PASSENGER_SAMPLE_PROMPTS
}

// বর্তমান সময় সংক্ষিপ্ত ফরম্যাটে দেখানোর হেল্পার
function formatCurrentTime(): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date())
}

let messageSequence = 0

// ইউনিক আইডি ও সময়সহ নতুন চ্যাট মেসেজ অবজেক্ট তৈরি করার হেল্পার
function createChatMessage(role: ChatRole, content: string): ChatMessage {
  messageSequence += 1
  return {
    id: `${role}-${messageSequence}`,
    role,
    content,
    createdAt: formatCurrentTime(),
  }
}

// ইউনিক কনভারসেশন আইডি তৈরির হেল্পার যাতে একই চ্যাট সেশনের আগের কথা মনে রাখা যায়
function createConversationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `chat-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

// ব্যাকএন্ডের POST /api/v1/chats থেকে স্ট্রিমিং টেক্সট পড়ে কলব্যাকে পাঠানোর হেল্পার
async function streamChatReply(
  message: string,
  conversationId: string,
  signal: AbortSignal,
  onChunk: (chunk: string) => void
): Promise<string> {
  const response = await fetch(`${API_BASE_URL}/chats`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    signal,
    body: JSON.stringify({ message, conversationId }),
  })

  if (!response.ok) {
    const errorPayload = (await response
      .json()
      .catch(() => null)) as ApiErrorResponse | null
    const errorMessage =
      errorPayload?.error?.message ??
      `Request failed with status ${response.status}`
    throw new Error(errorMessage)
  }

  const reader = response.body?.getReader()
  if (!reader) {
    const text = await response.text()
    if (text) {
      onChunk(text)
    }
    return text
  }

  const decoder = new TextDecoder()
  let fullText = ""

  while (true) {
    const { value, done } = await reader.read()
    if (done) {
      break
    }
    const chunk = decoder.decode(value, { stream: true })
    if (chunk) {
      fullText += chunk
      onChunk(chunk)
    }
  }

  const trailing = decoder.decode()
  if (trailing) {
    fullText += trailing
    onChunk(trailing)
  }

  return fullText
}

export interface ChatBotClientProps {
  userRole?: UserRole
}

// ড্যাশবোর্ডের ভেতরে মিনিমালিস্টিক AI চ্যাটবট UI কম্পোনেন্ট (POST /api/v1/chats এর সাথে যুক্ত)
export function ChatBotClient({ userRole = "user" }: ChatBotClientProps) {
  const samplePrompts = getSamplePromptsForRole(userRole)
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE])
  const [input, setInput] = useState<string>("")
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)
  const conversationIdRef = useRef<string | null>(null)

  // নতুন মেসেজ এলে চ্যাট তালিকা স্বয়ংক্রিয়ভাবে নিচে স্ক্রল করবে
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // কম্পোনেন্ট আনমাউন্ট হলে চলমান স্ট্রিম রিকোয়েস্ট বাতিল করা হচ্ছে
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  // ইউজারের মেসেজ Express ব্যাকএন্ডের POST /api/v1/chats-এ পাঠিয়ে স্ট্রিমিং রেসপন্স দেখায়
  async function handleSendMessage(rawText: string): Promise<void> {
    const query = rawText.trim()
    if (!query || isSubmitting) {
      return
    }

    if (!conversationIdRef.current) {
      conversationIdRef.current = createConversationId()
    }
    const activeConversationId = conversationIdRef.current

    const userMessage = createChatMessage("user", query)
    const assistantMessage = createChatMessage("assistant", "")
    const controller = new AbortController()
    abortControllerRef.current = controller

    setMessages((prev) => [...prev, userMessage, assistantMessage])
    setInput("")
    setIsSubmitting(true)

    try {
      // স্ট্রিমিং চাংকগুলো একে একে পড়ে অ্যাসিস্ট্যান্ট মেসেজে যোগ করা হচ্ছে
      const fullReply = await streamChatReply(
        query,
        activeConversationId,
        controller.signal,
        (chunk) => {
          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMessage.id
                ? { ...msg, content: msg.content + chunk }
                : msg
            )
          )
        }
      )

      if (!fullReply.trim()) {
        setMessages((prev) =>
          prev.map((msg) =>
            msg.id === assistantMessage.id
              ? { ...msg, content: "No response received." }
              : msg
          )
        )
      }
    } catch (error) {
      // ব্যবহারকারী ইচ্ছাকৃতভাবে চ্যাট রিসেট বা আনমাউন্ট করলে এরর টোস্ট দেখানো হবে না
      if (error instanceof DOMException && error.name === "AbortError") {
        return
      }

      const message =
        error instanceof Error ? error.message : "Failed to get AI response."
      toast.add({
        title: "Chat request failed",
        description: message,
        type: "error",
      })
      // এরর হলে খালি প্লেসহোল্ডার বাবলটি সরিয়ে দেওয়া হচ্ছে
      setMessages((prev) =>
        prev.filter((msg) => msg.id !== assistantMessage.id)
      )
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null
      }
      setIsSubmitting(false)
    }
  }

  function handleFormSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void handleSendMessage(input)
  }

  // Enter চাপলে মেসেজ সেন্ড হবে, আর Shift+Enter চাপলে নতুন লাইন তৈরি হবে
  function handleTextareaKeyDown(
    event: KeyboardEvent<HTMLTextAreaElement>
  ): void {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      void handleSendMessage(input)
    }
  }

  function handleClearChat(): void {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    conversationIdRef.current = null
    setIsSubmitting(false)
    setMessages([INITIAL_MESSAGE])
  }

  return (
    <Card className="flex h-[calc(100vh-15rem)] min-h-115 flex-col gap-0 border-slate-200 bg-white py-0 shadow-xs">
      {/* চ্যাট হেডার: অ্যাসিস্ট্যান্ট পরিচিতি ও চ্যাট রিসেট বাটন */}
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-800">
            <Sparkles aria-hidden="true" className="size-4" />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              RailSheba Assistant
            </p>
            <p className="text-xs text-slate-500">
              Ask questions about routes, schedules, and tickets
            </p>
          </div>
        </div>

        {messages.length > 1 ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleClearChat}
            className="text-slate-600 hover:text-slate-900"
          >
            <Trash2 aria-hidden="true" className="size-3.5" />
            <span>Clear</span>
          </Button>
        ) : null}
      </div>

      {/* স্ক্রলযোগ্য মেসেজ তালিকা */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
        {messages.map((message) => {
          const isUser = message.role === "user"

          return (
            <Message key={message.id} align={isUser ? "end" : "start"}>
              <Avatar className="size-8 shrink-0 self-end">
                <AvatarFallback
                  className={
                    isUser
                      ? "bg-emerald-800 text-white"
                      : "bg-slate-100 text-slate-700"
                  }
                >
                  {isUser ? (
                    <User aria-hidden="true" className="size-4" />
                  ) : (
                    <Bot aria-hidden="true" className="size-4" />
                  )}
                </AvatarFallback>
              </Avatar>

              <MessageContent className="gap-1">
                <Bubble
                  align={isUser ? "end" : "start"}
                  variant={isUser ? "default" : "muted"}
                  className={isUser ? undefined : "max-w-[92%] sm:max-w-[85%]"}
                >
                  <BubbleContent
                    className={
                      isUser
                        ? "bg-emerald-800 text-white"
                        : "bg-slate-100 px-4 py-3 text-slate-800"
                    }
                  >
                    {message.content ? (
                      isUser ? (
                        <p className="whitespace-pre-wrap">{message.content}</p>
                      ) : (
                        <ChatMarkdown content={message.content} />
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-slate-500">
                        <Loader2
                          aria-hidden="true"
                          className="size-3.5 animate-spin"
                        />
                        <span>Thinking...</span>
                      </span>
                    )}
                  </BubbleContent>
                </Bubble>
                <span
                  className={
                    isUser
                      ? "px-1 text-right text-[11px] text-slate-400"
                      : "px-1 text-left text-[11px] text-slate-400"
                  }
                >
                  {message.createdAt}
                </span>
              </MessageContent>
            </Message>
          )
        })}

        {/* প্রথম অবস্থায় দ্রুত ক্লিকযোগ্য নমুনা প্রশ্ন */}
        {messages.length === 1 ? (
          <div className="flex flex-wrap gap-2 pt-2">
            {samplePrompts.map((prompt) => (
              <Button
                key={prompt}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void handleSendMessage(prompt)}
                className="rounded-full border-slate-200 bg-white text-xs text-slate-700 hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-900"
              >
                {prompt}
              </Button>
            ))}
          </div>
        ) : null}

        <div ref={bottomRef} />
      </div>

      {/* নিচের ইনপুট ও সেন্ড বাটন ফর্ম */}
      <form
        onSubmit={handleFormSubmit}
        className="border-t border-slate-100 bg-slate-50/60 p-3 sm:p-4"
      >
        <div className="flex items-end gap-2">
          <Textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Ask about train routes, schedules, fares, or bookings..."
            rows={1}
            disabled={isSubmitting}
            aria-label="Chat message input"
            className="max-h-32 min-h-10 resize-none border-slate-200 bg-white text-sm text-slate-900 focus-visible:border-emerald-700 focus-visible:ring-emerald-700/20"
          />
          <Button
            type="submit"
            size="icon-lg"
            disabled={!input.trim() || isSubmitting}
            aria-label="Send message"
            className="shrink-0 bg-emerald-800 text-white hover:bg-emerald-700"
          >
            <Send aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </form>
    </Card>
  )
}
