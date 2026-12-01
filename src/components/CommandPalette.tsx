import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ArrowUpRight, Search, OctagonX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { terminalPages } from "@/lib/navigation";

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault(); setOpen((value) => !value);
      }
    };
    document.addEventListener("keydown", handle);
    return () => document.removeEventListener("keydown", handle);
  }, []);
  return <>
    <Button size="icon" variant="ghost" className="size-7 text-muted-foreground" aria-label="Open command palette" title="Command palette" onClick={() => setOpen(true)}><Search /></Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="max-w-[min(32rem,calc(100%-2rem))] overflow-hidden p-0">
        <DialogTitle className="sr-only">PolyBase command palette</DialogTitle>
        <DialogDescription className="sr-only">Choose a destination or emergency pause controls.</DialogDescription>
        <Command>
          <CommandInput placeholder="Search PolyBase…" />
          <CommandList>
            <CommandEmpty>No matching command.</CommandEmpty>
            <CommandGroup heading="Terminal">
              {terminalPages.map((page) => <CommandItem key={page.to} onSelect={() => { setOpen(false); navigate({ to: page.to }); }}><ArrowUpRight />{page.label}</CommandItem>)}
            </CommandGroup>
            <CommandGroup heading="Safety">
              <CommandItem onSelect={() => { setOpen(false); navigate({ to: "/vaults" }); }}><OctagonX className="text-loss" />Emergency pause controls</CommandItem>
            </CommandGroup>
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  </>;
}