"use client";

import * as React from "react";
import { Check, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export function CopyLinkButton({ token }: { token: string }) {
  const [copied, setCopied] = React.useState(false);

  async function copy() {
    const url = `${window.location.origin}/respond/${token}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Button variant="outline" size="xs" onClick={copy}>
      {copied ? <Check /> : <Link2 />}
      {copied ? t.volunteers.linkCopied : t.volunteers.copyLink}
    </Button>
  );
}
