"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

export function CopyUpdates({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-3">
      <p className="whitespace-pre-wrap text-sm leading-6">{text}</p>
      <Button
        type="button"
        variant="outline"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
        }}
      >
        {copied ? "Copied" : "Copy for SMT"}
      </Button>
    </div>
  );
}
