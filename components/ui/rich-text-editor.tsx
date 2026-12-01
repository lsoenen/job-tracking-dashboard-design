"use client"

import { useEffect } from "react"
import { CharacterCount, Placeholder } from "@tiptap/extensions"
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { Bold, Italic, List, ListOrdered, Strikethrough, Underline, type LucideIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

function escapeHtml(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

/** Saved notes are HTML; older notes were plain text, so turn those into paragraphs */
export function toEditorHtml(value: string) {
  if (!value) return ""
  if (/^\s*<(p|ul|ol|h\d|blockquote)[\s>]/i.test(value)) return value
  return value
    .split(/\n/)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("")
}

type ToolbarAction = {
  label: string
  shortcut: string
  icon: LucideIcon
  isActive: (editor: Editor) => boolean
  run: (editor: Editor) => void
}

const actions: ToolbarAction[] = [
  { label: "Bold", shortcut: "⌘B", icon: Bold, isActive: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { label: "Italic", shortcut: "⌘I", icon: Italic, isActive: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { label: "Underline", shortcut: "⌘U", icon: Underline, isActive: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
  { label: "Strikethrough", shortcut: "⌘⇧S", icon: Strikethrough, isActive: (e) => e.isActive("strike"), run: (e) => e.chain().focus().toggleStrike().run() },
  { label: "Bulleted list", shortcut: "⌘⇧8", icon: List, isActive: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { label: "Numbered list", shortcut: "⌘⇧7", icon: ListOrdered, isActive: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
]

type RichTextEditorProps = {
  /** HTML (plain text from older saves is converted) */
  value: string
  onChange: (html: string) => void
  /** id of the visible label */
  labelledBy: string
  placeholder?: string
  /** Maximum characters of text (not counting formatting) */
  maxLength?: number
  className?: string
}

/** A small rich text field: bold, italic, underline, strikethrough, and lists */
export function RichTextEditor({ value, onChange, labelledBy, placeholder, maxLength = 2000, className }: RichTextEditorProps) {
  const editor = useEditor({
    // Rendered on the client only, so the server and browser HTML always match
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: false, code: false, codeBlock: false, blockquote: false, horizontalRule: false, link: false }),
      Placeholder.configure({ placeholder }),
      CharacterCount.configure({ limit: maxLength }),
    ],
    content: toEditorHtml(value),
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-labelledby": labelledBy,
        class: cn(
          "min-h-48 w-full px-3 py-2.5 text-base leading-relaxed outline-none md:text-sm",
          "[&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_li>p]:my-0.5",
          "[&_p.is-editor-empty:first-child]:before:pointer-events-none [&_p.is-editor-empty:first-child]:before:float-left [&_p.is-editor-empty:first-child]:before:h-0 [&_p.is-editor-empty:first-child]:before:text-muted-foreground [&_p.is-editor-empty:first-child]:before:content-[attr(data-placeholder)]",
        ),
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getHTML()),
  })

  // Show new content when the value changes from outside (e.g. switching questions)
  useEffect(() => {
    if (!editor) return
    const current = editor.isEmpty ? "" : editor.getHTML()
    const next = toEditorHtml(value)
    if (next !== current) editor.commands.setContent(next, { emitUpdate: false })
  }, [editor, value])

  // Re-render the toolbar only when what's active changes
  const active = useEditorState({
    editor,
    selector: ({ editor }) => (editor ? actions.map((action) => action.isActive(editor)) : actions.map(() => false)),
  })

  return (
    <div
      className={cn(
        "flex w-full flex-col rounded-lg border border-input bg-transparent transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30",
        className,
      )}
    >
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border px-1.5 py-1">
        {actions.map((action, index) => {
          const Icon = action.icon
          const isActive = active?.[index] ?? false
          return (
            <Button
              key={action.label}
              type="button"
              size="icon-sm"
              variant={isActive ? "secondary" : "ghost"}
              aria-label={action.label}
              aria-pressed={isActive}
              title={`${action.label} (${action.shortcut})`}
              disabled={!editor}
              onClick={() => editor && action.run(editor)}
              className={index === 4 ? "ml-1.5" : undefined}
            >
              <Icon aria-hidden="true" />
            </Button>
          )
        })}
      </div>
      <EditorContent editor={editor} />
    </div>
  )
}
