import type {
  IRuleAuditIssue,
  IRuleAuditResult,
  RuleAuditSeverity,
} from "@/config";

type RGB = [number, number, number];

const SEVERITY_META: Record<
  RuleAuditSeverity,
  { label: string; color: RGB }
> = {
  high: { label: "ALTA", color: [185, 28, 28] },
  medium: { label: "MÉDIA", color: [180, 83, 9] },
  low: { label: "BAIXA", color: [29, 78, 216] },
};

function formatStamp(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(
    date.getDate(),
  )}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(
    date.getSeconds(),
  )}`;
}

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

export async function downloadRuleAuditPdf(result: IRuleAuditResult) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 16;
  const bottomMargin = 20;
  const contentWidth = pageWidth - margin * 2;
  let y = margin;

  const setTextColor = (color: RGB) => {
    doc.setTextColor(color[0], color[1], color[2]);
  };
  const setFillColor = (color: RGB) => {
    doc.setFillColor(color[0], color[1], color[2]);
  };
  const setDrawColor = (color: RGB) => {
    doc.setDrawColor(color[0], color[1], color[2]);
  };

  const ensureSpace = (height: number) => {
    if (y + height > pageHeight - bottomMargin) {
      doc.addPage();
      y = margin;
    }
  };

  const addParagraph = (
    text: string,
    options: {
      size?: number;
      style?: "normal" | "bold";
      color?: RGB;
      indent?: number;
      lineHeight?: number;
      spaceAfter?: number;
    } = {},
  ) => {
    const size = options.size ?? 10;
    const style = options.style ?? "normal";
    const color = options.color ?? [55, 65, 81];
    const indent = options.indent ?? 0;
    const lineHeight = options.lineHeight ?? size * 0.42;

    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    setTextColor(color as RGB);

    const lines = doc.splitTextToSize(text, contentWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, margin + indent, y);
      y += lineHeight;
    }
    y += options.spaceAfter ?? 1.5;
  };

  const addSectionTitle = (title: string, color: RGB) => {
    ensureSpace(16);
    y += 3;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    setTextColor(color);
    doc.text(title, margin, y);
    y += 3;

    setDrawColor(color);
    doc.setLineWidth(0.4);
    doc.line(margin, y, pageWidth - margin, y);
    y += 6;
  };

  const addIssue = (issue: IRuleAuditIssue, index: number) => {
    const severity =
      SEVERITY_META[issue.severity] ?? SEVERITY_META.medium;

    addParagraph(`[${severity.label}] ${index}. ${issue.title}`, {
      size: 10.5,
      style: "bold",
      color: severity.color,
      spaceAfter: 0.8,
    });

    if (issue.description) {
      addParagraph(issue.description, {
        size: 9.5,
        indent: 4,
        color: [75, 85, 99],
        spaceAfter: 0.8,
      });
    }

    if (issue.rules.length > 0) {
      addParagraph(
        `Regras: ${issue.rules
          .map((rule) => `${rule.category} / ${rule.title}`)
          .join(" | ")}`,
        {
          size: 8.8,
          indent: 4,
          color: [107, 114, 128],
          spaceAfter: 0.8,
        },
      );
    }

    if (issue.evidence.length > 0) {
      addParagraph("Evidências:", {
        size: 8.8,
        style: "bold",
        indent: 4,
        color: [107, 114, 128],
        spaceAfter: 0.4,
      });

      issue.evidence.forEach((evidence) => {
        addParagraph(`- ${evidence}`, {
          size: 8.5,
          indent: 7,
          color: [75, 85, 99],
          spaceAfter: 0.3,
        });
      });
    }

    if (issue.recommendation) {
      addParagraph(`Recomendação: ${issue.recommendation}`, {
        size: 9.2,
        indent: 4,
        color: [30, 64, 175],
        spaceAfter: 1.5,
      });
    }

    y += 2;
  };

  // Cabeçalho
  setFillColor([37, 99, 235]);
  doc.rect(0, 0, pageWidth, 28, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("Análise das regras da IA", margin, 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(
    `Gerado em ${formatDate(new Date())} | ${result.analyzedRules} regra(s) analisada(s)`,
    margin,
    21,
  );

  y = 38;

  // Resumo
  addSectionTitle("Resumo", [37, 99, 235]);
  const summaryLines = doc.splitTextToSize(
    result.summary,
    contentWidth - 8,
  ) as string[];
  const summaryHeight = Math.max(14, summaryLines.length * 4.2 + 8);
  ensureSpace(summaryHeight);

  setFillColor([239, 246, 255]);
  setDrawColor([191, 219, 254]);
  doc.setLineWidth(0.3);
  doc.roundedRect(margin, y, contentWidth, summaryHeight, 2, 2, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.8);
  setTextColor([30, 58, 138]);
  let summaryY = y + 6;
  summaryLines.forEach((line) => {
    doc.text(line, margin + 4, summaryY);
    summaryY += 4.2;
  });
  y += summaryHeight + 6;

  // Conflitos
  addSectionTitle("Conflitos encontrados", [185, 28, 28]);
  if (result.conflicts.length === 0) {
    addParagraph("Nenhum conflito encontrado.", {
      size: 9.5,
      color: [22, 163, 74],
      spaceAfter: 2,
    });
  } else {
    result.conflicts.forEach((issue, index) => {
      addIssue(issue, index + 1);
    });
  }

  // Ambiguidades
  addSectionTitle("Pontos que precisam de mais clareza", [180, 83, 9]);
  if (result.ambiguities.length === 0) {
    addParagraph("Nenhum ponto ambíguo encontrado.", {
      size: 9.5,
      color: [22, 163, 74],
      spaceAfter: 2,
    });
  } else {
    result.ambiguities.forEach((issue, index) => {
      addIssue(issue, index + 1);
    });
  }

  // Rodapé com paginação
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    setTextColor([156, 163, 175]);
    doc.text("Análise de regras da IA — Gree Hotel", margin, pageHeight - 9);
    doc.text(
      `Página ${page} de ${totalPages}`,
      pageWidth - margin,
      pageHeight - 9,
      { align: "right" },
    );
  }

  const now = new Date();
  doc.save(`analise-regras-ia-${formatStamp(now)}.pdf`);
}
