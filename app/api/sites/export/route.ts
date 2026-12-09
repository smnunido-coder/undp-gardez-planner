import { getCurrentUser } from "@/lib/auth";
import { listSites } from "@/lib/site-queries";

function xml(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return safe.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

const HEADERS = [
  "ID",
  "Activity",
  "Sector",
  "Project/Programme",
  "Donor",
  "Implementing Partner",
  "Contract/Grant No.",
  "Province",
  "District",
  "Target villages / Site",
  "Units",
  "Status",
  "Stage",
  "Start date",
  "End date",
  "Progress %",
  "Budget (USD)",
  "Latest update",
  "Update date",
  "Next step",
  "Risk / Issue",
  "RAG",
  "Focal person",
  "Data note",
] as const;

export async function GET(request: Request) {
  await getCurrentUser();
  const url = new URL(request.url);
  const sites = (await listSites()).filter((site) => {
    const programme = url.searchParams.get("programme") ?? "";
    const province = url.searchParams.get("province") ?? "";
    const status = url.searchParams.get("status") ?? "";
    const rag = url.searchParams.get("rag") ?? "";
    if (programme && site.programme !== programme) return false;
    if (province && site.province !== province) return false;
    if (status && site.status !== status) return false;
    if (rag && site.rag !== rag) return false;
    return true;
  });
  const values = (site: (typeof sites)[number]) => [
    site.id,
    site.activity,
    site.sector,
    site.programme,
    site.donor,
    site.partner,
    site.contractRef,
    site.province,
    site.district,
    site.villages,
    site.units,
    site.status,
    site.stage,
    site.startDate ?? "",
    site.endDate ?? "",
    site.progress,
    site.budget,
    site.latestUpdate,
    site.updateDate ?? "",
    site.nextStep,
    site.risk,
    site.rag,
    site.focal,
    site.dataNote,
  ];
  const head = HEADERS.map((header) => `<Cell><Data ss:Type="String">${xml(header)}</Data></Cell>`).join("");
  const body = sites
    .map((site) => `<Row>${values(site).map((value) => `<Cell><Data ss:Type="String">${xml(value)}</Data></Cell>`).join("")}</Row>`)
    .join("");
  const workbook = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Worksheet ss:Name="Tracker"><Table><Row>${head}</Row>${body}</Table></Worksheet>
</Workbook>`;
  return new Response(workbook, {
    headers: {
      "Content-Type": "application/vnd.ms-excel",
      "Content-Disposition": 'attachment; filename="SER-tracker.xls"',
      "Cache-Control": "no-store",
    },
  });
}
