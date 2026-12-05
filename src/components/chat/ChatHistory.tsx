import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Code2, Palette, LayoutDashboard, Rocket, Boxes, Pin, Folder, ChevronRight, MoreHorizontal, Pencil, Trash2, FolderInput } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { historyGroup, HISTORY_GROUPS } from "@/lib/chat-features";
import type { ChatSession } from "@/lib/types";
const tiles = [{ Icon: Code2, tone: "bg-chart-1/15 text-chart-1" }, { Icon: Palette, tone: "bg-chart-2/15 text-chart-2" }, { Icon: LayoutDashboard, tone: "bg-chart-3/15 text-chart-3" }, { Icon: Rocket, tone: "bg-chart-4/15 text-chart-4" }, { Icon: Boxes, tone: "bg-chart-5/15 text-chart-5" }];
export function ChatHistory({ items, activeId, busy, onOpen, onRename, onDelete, onOrganize }: { items: ChatSession[]; activeId: string; busy: boolean; onOpen: () => void; onRename: (item: ChatSession) => void; onDelete: (id: string) => void; onOrganize: (item: ChatSession, action: "pin" | "folder" | "remove") => void }) {
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const row = (item: ChatSession) => {
    const hash = [...item.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0);
    const tile = tiles[hash % tiles.length] ?? tiles[0];
    if (!tile) return null;
    return <li key={item.id} className={`group flex min-w-0 items-center gap-2 rounded-lg pl-2 pr-1 ${activeId === item.id ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/60"}`}>
      <span className={`flex size-7 shrink-0 items-center justify-center rounded-md ${tile.tone}`}><tile.Icon className="size-3.5" /></span>
      <Link to="/chat/$id" params={{ id: item.id }} dir="auto" className="min-w-0 flex-1 truncate py-2.5 text-xs" onClick={(e) => { if (busy) e.preventDefault(); else onOpen(); }}>{item.description || "Untitled chat"}</Link>
      <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" disabled={busy} aria-label={`Options for ${item.description}`} className="size-7 shrink-0 text-muted-foreground lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100"><MoreHorizontal className="size-3.5" /></Button></DropdownMenuTrigger><DropdownMenuContent align="start">
        <DropdownMenuItem onSelect={() => onOrganize(item, "pin")}><Pin />{item.pinned ? "Unpin" : "Pin conversation"}</DropdownMenuItem>
        <DropdownMenuItem onSelect={() => onOrganize(item, "folder")}><FolderInput />Move to project folder</DropdownMenuItem>
        {item.folder && <DropdownMenuItem onSelect={() => onOrganize(item, "remove")}><Folder />Remove from folder</DropdownMenuItem>}
        <DropdownMenuItem onSelect={() => onRename(item)}><Pencil />Rename</DropdownMenuItem>
        <DropdownMenuItem className="text-destructive" onSelect={() => onDelete(item.id)}><Trash2 />Delete</DropdownMenuItem>
      </DropdownMenuContent></DropdownMenu>
    </li>;
  };
  const pinned = items.filter((item) => item.pinned);
  const folders = [...new Set(items.flatMap((item) => item.folder ? [item.folder] : []))];
  return <>
    <section className="mb-4"><h2 className="flex items-center gap-2 px-2 py-2 text-[11px] font-medium text-muted-foreground"><Pin className="size-3" />Pinned <span className="ml-auto">{pinned.length}</span></h2>{pinned.length ? <ul className="space-y-0.5">{pinned.map(row)}</ul> : <p className="px-2 pb-1 text-[11px] text-muted-foreground/70">No pinned chats</p>}</section>
    <section className="mb-4"><h2 className="px-2 py-2 text-[11px] font-medium text-muted-foreground">Projects <span className="float-right">{folders.length}</span></h2>{folders.map((folder) => { const chats = items.filter((item) => item.folder === folder); const closed = collapsed.includes(folder); return <div key={folder} className="mb-1"><Button variant="ghost" className="h-9 w-full justify-start gap-2 px-2 text-xs font-medium" aria-expanded={!closed} onClick={() => setCollapsed((prev) => closed ? prev.filter((name) => name !== folder) : [...prev, folder])}><ChevronRight className={`size-3 transition-transform ${closed ? "" : "rotate-90"}`} /><Folder className="size-4 text-chart-3" /><span className="min-w-0 flex-1 truncate text-left">{folder}</span><span className="text-[11px] text-muted-foreground">{chats.length}</span></Button>{!closed && <ul className="ml-3 space-y-0.5 border-l border-border pl-1">{chats.map(row)}</ul>}</div>; })}</section>
    {HISTORY_GROUPS.map((group) => { const chats = items.filter((item) => !item.pinned && !item.folder && historyGroup(item.updated_at, new Date()) === group); return chats.length ? <section key={group} className="mb-4"><h2 className="px-2 py-2 text-[11px] font-medium text-muted-foreground">{group}</h2><ul className="space-y-0.5">{chats.map(row)}</ul></section> : null; })}
  </>;
}
