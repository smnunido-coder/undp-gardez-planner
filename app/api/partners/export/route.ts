import { NextResponse } from "next/server";
import { getOptionalUser } from "@/lib/auth";
import { consolidatedUpdates, listIssues, listWeeks } from "@/lib/partner-queries";

function xml(value: string): string {
  const safe = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return safe.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function sheet(name: string, headers: string[], rows: string[][]): string {
  const head = headers.map((header) => `<Cell><Data ss:Type="String">${xml(header)}</Data></Cell>`).join("");
  const body = rows
    .map((row) => `<Row>${row.map((value) => `<Cell><Data ss:Type="String">${xml(value)}</Data></Cell>`).join("")}</Row>`)
    .join("");
  return `<Worksheet ss:Name="${xml(name)}"><Table><Row>${head}</Row>${body}</Table></Worksheet>`;
}

export async function GET(request: Request) {
  const user = await getOptionalUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(request.url);
  const week = url.searchParams.get("week") ?? "";
  const weeks = await listWeeks();
  const ending = weeks.some((item) => item.ending === week) ? week : weeks[0]?.ending ?? "";
  const updates = await consolidatedUpdates({
    week: ending,
    partnerId: url.searchParams.get("partner") ?? "",
    project: url.searchParams.get("project") ?? "",
    province: url.searchParams.get("province") ?? "",
  });
  const issues = await listIssues({
    partnerId: url.searchParams.get("partner") ?? "",
    status: url.searchParams.get("status") ?? "",
    week: url.searchParams.get("issueWeek") ?? "",
  });
  const workbook = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
${sheet(
  "Weekly Updates",
  ["Partner", "Project", "Province", "Focal", "Target", "Week", "Achieved", "Plan", "Issues / risks", "Discussion", "Add to issue log"],
  updates.map((row) => [row.partnerName, row.project, row.province, row.focal, row.activityName, ending, row.updates, row.plan, row.issues, row.discussion, row.addToLog ? "Yes" : ""]),
)}
${sheet(
  "Issue Log",
  ["Week", "Partner", "Project", "Activity", "Issue", "Status", "Action by", "Remarks"],
  issues.map((row) => [row.weekEnding, row.partnerName, row.project, row.activityName, row.issue, row.status, row.actionBy, row.remarks]),
)}
</Workbook>`;
  return new NextResponse(workbook, {
    headers: {
      "Content-Type": "application/vnd.ms-excel; charset=utf-8",
      "Content-Disposition": `attachment; filename="ser-partner-updates-${ending || "all"}.xls"`,
      "Cache-Control": "no-store",
    },
  });
}
