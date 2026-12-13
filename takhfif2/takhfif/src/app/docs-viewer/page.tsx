import React from "react";
import fs from "fs/promises";
import path from "path";
import DocsViewerClient, { DocFileItem } from "@/components/DocsViewerClient";

const DOC_META: { filename: string; title: string }[] = [
  { filename: "README.md", title: "راهنمای مستندات" },
  { filename: "mindmap.md", title: "نقشه ذهنی (Mindmap)" },
  { filename: "sitemap.md", title: "نقشه صفحات (Sitemap)" },
  { filename: "user-flows.md", title: "جریان‌های کاربری" },
  { filename: "state-machines.md", title: "ماشین‌های وضعیت" },
  { filename: "database.md", title: "طراحی دیتابیس (ER)" },
  { filename: "permissions.md", title: "ماتریس دسترسی" },
  { filename: "api-outline.md", title: "فهرست APIها" },
  { filename: "threat-model.md", title: "مدل تهدید امنیتی" },
];

export default async function DocsViewerPage() {
  const docsDir = path.join(process.cwd(), "docs");
  const loaded: DocFileItem[] = [];

  for (const meta of DOC_META) {
    try {
      const content = await fs.readFile(path.join(docsDir, meta.filename), "utf8");
      loaded.push({
        filename: meta.filename,
        title: meta.title,
        content,
      });
    } catch {
      // skip if missing
    }
  }

  return <DocsViewerClient docs={loaded} />;
}
