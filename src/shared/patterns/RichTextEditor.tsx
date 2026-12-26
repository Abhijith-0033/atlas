import { useMemo, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import { isSafeLink, parseDoc, sanitizeDoc, EMPTY_DOC } from '@/domain/notes/richtext'
import { Icon, type IconName } from '@/shared/ui/Icon'

interface Props {
  id: string
  label: string
  /** JSON document string. Empty means a blank note. */
  value: string
  onChange: (json: string) => void
}

function ToolButton({ label, icon, active, onClick }: { label: string; icon: IconName; active?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="tool" aria-label={label} title={label} aria-pressed={active} onClick={onClick}>
      <Icon name={icon} size={17} />
    </button>
  )
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linkOpen, setLinkOpen] = useState(false)
  const [url, setUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const openLink = () => {
    setUrl((editor.getAttributes('link').href as string | undefined) ?? '')
    setError(null)
    setLinkOpen(!linkOpen)
  }
  const applyLink = () => {
    const href = url.trim()
    if (!isSafeLink(href)) return setError('Use a link that starts with https://, http:// or mailto:')
    editor.chain().focus().extendMarkRange('link').setLink({ href }).run()
    setLinkOpen(false)
  }
  const c = () => editor.chain().focus()
  return (
    <div className="rte-toolbar" role="toolbar" aria-label="Formatting">
      <ToolButton label="Bold" icon="bold" active={editor.isActive('bold')} onClick={() => c().toggleBold().run()} />
      <ToolButton label="Italic" icon="italic" active={editor.isActive('italic')} onClick={() => c().toggleItalic().run()} />
      <ToolButton
        label="Heading"
        icon="h2"
        active={editor.isActive('heading', { level: 2 })}
        onClick={() => c().toggleHeading({ level: 2 }).run()}
      />
      <ToolButton
        label="Subheading"
        icon="h3"
        active={editor.isActive('heading', { level: 3 })}
        onClick={() => c().toggleHeading({ level: 3 }).run()}
      />
      <ToolButton label="Bulleted list" icon="bulletList" active={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()} />
      <ToolButton
        label="Numbered list"
        icon="orderedList"
        active={editor.isActive('orderedList')}
        onClick={() => c().toggleOrderedList().run()}
      />
      <ToolButton label="Checklist" icon="checklist" active={editor.isActive('taskList')} onClick={() => c().toggleTaskList().run()} />
      <ToolButton label="Link" icon="link" active={editor.isActive('link')} onClick={openLink} />
      <ToolButton label="Undo" icon="undo" onClick={() => c().undo().run()} />
      <ToolButton label="Redo" icon="redo" onClick={() => c().redo().run()} />
      {linkOpen && (
        <div className="rte-link">
          <input type="url" aria-label="Link address" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button type="button" className="btn sm create" onClick={applyLink}>
            Apply
          </button>
          <button
            type="button"
            className="btn sm cancel"
            onClick={() => {
              c().extendMarkRange('link').unsetLink().run()
              setLinkOpen(false)
            }}
          >
            Remove
          </button>
          {error && (
            <span className="err" role="alert">
              {error}
            </span>
          )}
        </div>
      )}
    </div>
  )
}

/** Loaded lazily (default export for React.lazy) so the editor never slows first paint. */
export default function RichTextEditor({ id, label, value, onChange }: Props) {
  const initial = useMemo(() => sanitizeDoc(parseDoc(value) ?? EMPTY_DOC), []) // eslint-disable-line react-hooks/exhaustive-deps
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        protocols: ['mailto'],
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
    ],
    content: initial,
    editorProps: { attributes: { id, role: 'textbox', 'aria-multiline': 'true', 'aria-label': label, class: 'rte-body' } },
    onUpdate: ({ editor: e }) => onChange(JSON.stringify(e.getJSON())),
  })
  if (!editor) return null
  return (
    <div className="rte">
      <Toolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  )
}
