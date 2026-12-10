"use client"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Message, MessageContent } from "@/components/ui/message"
import { Textarea } from "@/components/ui/textarea"
import { Bot, Send, Sparkles, Trash2, User } from "lucide-react"
import { type FormEvent, type KeyboardEvent, useEffect, useRef, useState } from "react"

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

const SAMPLE_PROMPTS: readonly string[] = [
  "Trains from Dhaka to Sylhet",
  "Check SNIGDHA seat fare",
  "How do I cancel a PNR?",
]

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

// ড্যাশবোর্ডের ভেতরে মিনিমালিস্টিক AI চ্যাটবট UI কম্পোনেন্ট (পরবর্তীতে ব্যাকএন্ড API যুক্ত হবে)
export function ChatBotClient() {
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE])
  const [input, setInput] = useState<string>("")
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)
  const bottomRef = useRef<HTMLDivElement | null>(null)

  // নতুন মেসেজ এলে চ্যাট তালিকা স্বয়ংক্রিয়ভাবে নিচে স্ক্রল করবে
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  // ইউজারের মেসেজ সাবমিট হ্যান্ডলার (পরবর্তীতে এখানে ব্যাকএন্ড API কল করা হবে)
  async function handleSendMessage(rawText: string): Promise<void> {
    const query = rawText.trim()
    if (!query || isSubmitting) {
      return
    }

    const userMessage = createChatMessage("user", query)

    setMessages((prev) => [...prev, userMessage])
    setInput("")
    setIsSubmitting(true)

    try {
      // TODO: পরবর্তীতে ব্যাকএন্ড চ্যাট API কল করে প্রকৃত রেসপন্স এখানে সেট করা হবে
      const replyMessage = createChatMessage(
        "assistant",
        `Backend API is not connected yet. Received your query: "${query}"`
      )
      setMessages((prev) => [...prev, replyMessage])
    } finally {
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
              Client-side preview — ready for API integration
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
                >
                  <BubbleContent
                    className={
                      isUser
                        ? "bg-emerald-800 text-white"
                        : "bg-slate-100 text-slate-800"
                    }
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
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
            {SAMPLE_PROMPTS.map((prompt) => (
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
