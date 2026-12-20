import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, ChevronDown, Heading2, Italic, Link2, List, ListOrdered, Table2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Menu, MenuItem, TextInput } from "@/components/ui";

export function RichTextEditor({
  value,
  onChange,
  placeholder = "Write the note…",
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [url, setUrl] = useState("");
  const editor = useEditor({
    immediatelyRender: true,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false, autolink: true, protocols: ["http", "https", "mailto"] }),
      TableKit.configure({ table: { resizable: false, renderWrapper: true } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value || "<p></p>",
    editorProps: { attributes: { class: "fn-editor fn-prose px-3 py-2 outline-none" } },
    onUpdate: ({ editor: current }) => onChange(current.getHTML()),
  });

  if (!editor) return null;

  const applyLink = () => {
    const next = url.trim();
    if (!next) {
      editor.chain().focus().unsetLink().run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: next }).run();
    }
    setLinkOpen(false);
  };

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="flex flex-wrap items-center gap-1 border-b border-border px-2 py-1.5">
        <ToolButton
          label="Bold"
          active={editor.isActive("bold")}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="size-3.5" />
        </ToolButton>
        <ToolButton
          label="Italic"
          active={editor.isActive("italic")}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="size-3.5" />
        </ToolButton>
        <ToolButton
          label="Heading"
          active={editor.isActive("heading", { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="size-3.5" />
        </ToolButton>
        <ToolButton
          label="Bullet list"
          active={editor.isActive("bulletList")}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="size-3.5" />
        </ToolButton>
        <ToolButton
          label="Numbered list"
          active={editor.isActive("orderedList")}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="size-3.5" />
        </ToolButton>
        <ToolButton
          label="Link"
          active={editor.isActive("link")}
          onClick={() => {
            setUrl(editor.getAttributes("link").href ?? "");
            setLinkOpen((open) => !open);
          }}
        >
          <Link2 className="size-3.5" />
        </ToolButton>
        <ToolButton
          label="Insert table"
          active={editor.isActive("table")}
          onClick={() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
        >
          <Table2 className="size-3.5" />
        </ToolButton>
        {editor.isActive("table") ? (
          <Menu
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1 px-2 text-xs"
                aria-label="Table options"
              >
                Table
                <ChevronDown className="size-3.5" aria-hidden />
              </Button>
            }
          >
            <MenuItem onSelect={() => editor.chain().focus().addRowAfter().run()}>Add Row Below</MenuItem>
            <MenuItem onSelect={() => editor.chain().focus().addColumnAfter().run()}>Add Column Right</MenuItem>
            <MenuItem onSelect={() => editor.chain().focus().toggleHeaderRow().run()}>Toggle Header Row</MenuItem>
            <MenuItem onSelect={() => editor.chain().focus().deleteRow().run()} danger>
              Delete Row
            </MenuItem>
            <MenuItem onSelect={() => editor.chain().focus().deleteColumn().run()} danger>
              Delete Column
            </MenuItem>
            <MenuItem onSelect={() => editor.chain().focus().deleteTable().run()} danger>
              Delete Table
            </MenuItem>
          </Menu>
        ) : null}
      </div>
      {linkOpen ? (
        <div className="flex gap-2 border-b border-border px-2 py-2">
          <TextInput value={url} placeholder="https://" onChange={(event) => setUrl(event.target.value)} />
          <Button type="button" variant="outline" size="sm" onClick={applyLink}>
            Apply
          </Button>
        </div>
      ) : null}
      <EditorContent editor={editor} />
    </div>
  );
}

function ToolButton({
  label,
  active = false,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className={cn("px-2", active && "bg-muted")}
          aria-label={label}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
