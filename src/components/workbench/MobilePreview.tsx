import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** QR code that opens the project's public page on a phone. */
export function MobilePreview({ projectId, disabled }: { projectId: string; disabled: boolean }) {
  const [url, setUrl] = useState("");
  return (
    <Dialog onOpenChange={(open) => { if (open) setUrl(`${window.location.origin}/project/${projectId}`); }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" title="Open on phone" aria-label="Open on phone" disabled={disabled || !projectId}>
          <Smartphone />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Open on your phone</DialogTitle>
          <DialogDescription>Scan with your phone camera. The project must be made public from the project library; save to show your latest changes there.</DialogDescription>
        </DialogHeader>
        {url && <div className="mx-auto rounded-lg bg-white p-4"><QRCodeSVG value={url} size={200} /></div>}
        <p className="break-all text-center text-xs text-muted-foreground">{url}</p>
      </DialogContent>
    </Dialog>
  );
}
