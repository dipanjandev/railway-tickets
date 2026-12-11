"use client"

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
} from "@/components/ui/code-block"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import Link from "next/link"
import { Children, isValidElement, type ReactNode } from "react"
import Markdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

interface ChatMarkdownProps {
  content: string
}

// ReactNode থেকে প্লেইন টেক্সট বের করার হেল্পার (কোড ব্লক কপি করার জন্য)
function extractTextContent(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractTextContent).join("")
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return extractTextContent(node.props.children)
  }
  return ""
}

// Markdown উপাদানগুলোকে Tailwind ও shadcn/ui কম্পোনেন্টে ম্যাপ করা হচ্ছে
const MARKDOWN_COMPONENTS: Components = {
  h1: ({ children }) => (
    <h1 className="mt-3 mb-1.5 text-base font-bold text-slate-900 first:mt-0">
      {children}
    </h1>
  ),
  h2: ({ children }) => (
    <h2 className="mt-3 mb-1.5 text-sm font-bold text-slate-900 first:mt-0">
      {children}
    </h2>
  ),
  h3: ({ children }) => (
    <h3 className="mt-2.5 mb-1 text-sm font-semibold text-slate-900 first:mt-0">
      {children}
    </h3>
  ),
  h4: ({ children }) => (
    <h4 className="mt-2 mb-1 text-xs font-semibold tracking-wide text-slate-800 uppercase first:mt-0">
      {children}
    </h4>
  ),
  p: ({ children }) => (
    <p className="my-1.5 leading-relaxed text-slate-800 first:mt-0 last:mb-0">
      {children}
    </p>
  ),
  ul: ({ children }) => (
    <ul className="my-2 list-disc space-y-1 pl-5 text-slate-800 first:mt-0 last:mb-0">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="my-2 list-decimal space-y-1 pl-5 text-slate-800 first:mt-0 last:mb-0">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-slate-900">{children}</strong>
  ),
  em: ({ children }) => <em className="text-slate-700 italic">{children}</em>,
  hr: () => <hr className="my-3 border-slate-200" />,
  blockquote: ({ children }) => (
    <blockquote className="my-2 border-l-2 border-emerald-700/50 pl-3 text-slate-600 italic">
      {children}
    </blockquote>
  ),
  a: ({ href, children }) => {
    if (href && href.startsWith("/")) {
      return (
        <Link
          href={href}
          className="font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-700"
        >
          {children}
        </Link>
      )
    }

    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer noopener"
        className="font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-700"
      >
        {children}
      </a>
    )
  },
  code: ({ children }) => (
    <code className="rounded bg-slate-200/75 px-1.5 py-0.5 font-mono text-xs text-slate-900">
      {children}
    </code>
  ),
  pre: ({ children }) => {
    const firstChild = Children.toArray(children)[0]
    const codeText = extractTextContent(firstChild ?? children).replace(
      /\n$/,
      ""
    )
    return (
      <CodeBlock size="sm" className="my-2.5 bg-white">
        <CodeBlockActions>
          <CodeBlockCopyButton value={codeText} />
        </CodeBlockActions>
        <CodeBlockContent>{codeText}</CodeBlockContent>
      </CodeBlock>
    )
  },
  table: ({ children }) => (
    <div className="my-2.5 overflow-hidden rounded-lg border border-slate-200 bg-white">
      <Table className="text-xs sm:text-sm">{children}</Table>
    </div>
  ),
  thead: ({ children }) => (
    <TableHeader className="bg-slate-50">{children}</TableHeader>
  ),
  tbody: ({ children }) => <TableBody>{children}</TableBody>,
  tr: ({ children }) => (
    <TableRow className="border-slate-200 hover:bg-slate-50/70">
      {children}
    </TableRow>
  ),
  th: ({ children }) => (
    <TableHead className="h-9 px-3 py-2 text-xs font-semibold whitespace-normal text-slate-900">
      {children}
    </TableHead>
  ),
  td: ({ children }) => (
    <TableCell className="px-3 py-2 align-top whitespace-normal text-slate-700">
      {children}
    </TableCell>
  ),
}

// মডেল যদি ভুল করে LaTeX তীর চিহ্ন ($\rightarrow$ বা \rightarrow) পাঠায়, সেগুলোকে সাধারণ ইউনিকোড অ্যারোতে রূপান্তর করে
function normalizeChatMarkdown(content: string): string {
  return content
    .replace(/\$\s*\\(?:rightarrow|to)\s*\$/g, "→")
    .replace(/\$\s*\\leftarrow\s*\$/g, "←")
    .replace(/\$\s*\\leftrightarrow\s*\$/g, "↔")
    .replace(/\\rightarrow\b/g, "→")
    .replace(/\\leftarrow\b/g, "←")
    .replace(/\\leftrightarrow\b/g, "↔")
}

// AI-এর Markdown ও GFM টেবিল রেসপন্স সুন্দরভাবে ফরম্যাট করে দেখানোর কম্পোনেন্ট
export function ChatMarkdown({ content }: Readonly<ChatMarkdownProps>) {
  const normalizedContent = normalizeChatMarkdown(content)

  return (
    <div className="min-w-0 text-sm">
      <Markdown remarkPlugins={[remarkGfm]} components={MARKDOWN_COMPONENTS}>
        {normalizedContent}
      </Markdown>
    </div>
  )
}
