using System.Globalization;
using System.IO.Compression;
using System.Net;
using System.Security;
using System.Text;
using NodaTime;

namespace HyveReactApp.Helpers
{
    // Turns DashboardReportBuilder.Data into the e-mail (inline-styled HTML that renders in
    // Outlook/Gmail) and an .xlsx workbook (written by hand: no extra NuGet package).
    public static class DashboardReportRenderer
    {
        // ------------------------------------------------------------------ texts (en / ar)
        private static readonly Dictionary<string, (string En, string Ar)> Texts = new()
        {
            ["NewUsers"] = ("New users", "مستخدمون جدد"),
            ["SignIns"] = ("Successful sign-ins", "عمليات تسجيل دخول ناجحة"),
            ["FailedSignIns"] = ("Failed sign-ins", "محاولات دخول فاشلة"),
            ["ActiveUsers"] = ("Active users", "المستخدمون النشطون"),
            ["AuditChanges"] = ("Data changes", "تغييرات البيانات"),
            ["TotalUsers"] = ("Total users", "إجمالي المستخدمين"),
            ["DisabledUsers"] = ("Disabled users", "المستخدمون المعطّلون"),
            ["ActiveSessions"] = ("Active sessions", "الجلسات النشطة"),
            ["RightNow"] = ("Right now", "الوضع الحالي"),
            ["VsPrev"] = ("vs previous period", "مقارنة بالفترة السابقة"),
            ["New"] = ("new", "جديد"),
            ["UsersByRole"] = ("Users by role", "المستخدمون حسب الدور"),
            ["SignInsByResult"] = ("Sign-ins by result", "تسجيلات الدخول حسب النتيجة"),
            ["TopChanged"] = ("Most changed data", "البيانات الأكثر تغييراً"),
            ["Role"] = ("Role", "الدور"),
            ["Result"] = ("Result", "النتيجة"),
            ["Table"] = ("Table", "الجدول"),
            ["Count"] = ("Count", "العدد"),
            ["NoData"] = ("Nothing in this period.", "لا توجد بيانات في هذه الفترة."),
            ["Open"] = ("Open the dashboard", "افتح لوحة التحكم"),
            ["Attached"] = ("The full lists of new users and failed sign-ins are in the attached Excel workbook.", "القوائم الكاملة للمستخدمين الجدد ومحاولات الدخول الفاشلة موجودة في ملف Excel المرفق."),
            ["Footer"] = ("You get this e-mail because you are on the recipient list of the scheduled report “{0}”. An administrator can change or stop it from Dashboard → Export → Scheduled reports.",
                          "تصلك هذه الرسالة لأنك ضمن قائمة المستلمين للتقرير المجدول «{0}». يمكن للمسؤول تعديله أو إيقافه من لوحة التحكم ← تصدير ← التقارير المجدولة."),
            ["Generated"] = ("Generated", "أُنشئ في"),
            ["Summary"] = ("Summary", "الملخص"),
            ["Metric"] = ("Metric", "المؤشر"),
            ["ThisPeriod"] = ("This period", "هذه الفترة"),
            ["PrevPeriod"] = ("Previous period", "الفترة السابقة"),
            ["Change"] = ("Change %", "التغيّر %"),
            ["Period"] = ("Period", "الفترة"),
            ["Date"] = ("Date", "التاريخ"),
            ["Name"] = ("Name", "الاسم"),
            ["Email"] = ("E-mail", "البريد الإلكتروني"),
            ["Phone"] = ("Phone", "الهاتف"),
            ["Roles"] = ("Roles", "الأدوار"),
            ["User"] = ("User", "المستخدم"),
            ["Reason"] = ("Reason", "السبب"),
            ["Ip"] = ("IP address", "عنوان IP"),
            ["Device"] = ("Device", "الجهاز"),
            ["NewUserList"] = ("New users", "المستخدمون الجدد"),
            ["FailedList"] = ("Failed sign-ins", "محاولات الدخول الفاشلة"),
            ["Breakdown"] = ("Breakdown", "التفاصيل"),
        };

        private static string T(string lang, string key) =>
            Texts.TryGetValue(key, out var v) ? (IsAr(lang) ? v.Ar : v.En) : key;

        private static bool IsAr(string lang) => (lang ?? "").StartsWith("ar", StringComparison.OrdinalIgnoreCase);

        private static readonly CultureInfo Inv = CultureInfo.InvariantCulture;
        private static string Num(decimal v) => v.ToString("#,##0", Inv);
        private static string H(string s) => WebUtility.HtmlEncode(s ?? "");

        // ------------------------------------------------------------------ dates
        public static DateTimeZone Zone(string tzId) =>
            (!string.IsNullOrWhiteSpace(tzId) ? DateTimeZoneProviders.Tzdb.GetZoneOrNull(tzId) : null) ?? DateTimeZone.Utc;

        public static DateTime ToLocal(DateTime utc, DateTimeZone zone) =>
            Instant.FromDateTimeUtc(DateTime.SpecifyKind(utc, DateTimeKind.Utc)).InZone(zone).ToDateTimeUnspecified();

        // "1 – 7 Nov 2026", "Mon 10 Nov 2026" or "Oct 2026"
        public static string RangeText(DateTime fromUtc, DateTime toUtc, DateTimeZone zone, string lang)
        {
            var culture = IsAr(lang) ? new CultureInfo("ar-LB") : new CultureInfo("en-GB");
            var a = ToLocal(fromUtc, zone).Date;
            var b = ToLocal(toUtc.AddTicks(-1), zone).Date; // inclusive end
            if (b < a) b = a;
            if (a == b) return a.ToString("ddd d MMM yyyy", culture);
            if (a.Day == 1 && b == a.AddMonths(1).AddDays(-1)) return a.ToString("MMMM yyyy", culture);
            if (a.Year == b.Year && a.Month == b.Month) return $"{a.Day} – {b.ToString("d MMM yyyy", culture)}";
            if (a.Year == b.Year) return $"{a.ToString("d MMM", culture)} – {b.ToString("d MMM yyyy", culture)}";
            return $"{a.ToString("d MMM yyyy", culture)} – {b.ToString("d MMM yyyy", culture)}";
        }

        // ------------------------------------------------------------------ e-mail
        public static string EmailHtml(DashboardReportBuilder.Data d, string reportName, string appName, string lang, DateTimeZone zone, string dashboardUrl, bool excelAttached)
        {
            bool rtl = IsAr(lang);
            string align = rtl ? "right" : "left", end = rtl ? "left" : "right";
            var range = RangeText(d.FromUtc, d.ToUtc, zone, lang);
            var sb = new StringBuilder();

            // upIsGood = false for metrics where a rise is bad news (failed sign-ins).
            string Delta(DashboardReportBuilder.Metric m, bool upIsGood = true)
            {
                if (m.ChangePct is not double pct)
                    return m.Value == 0 ? "<span style=\"color:#a1a1aa\">—</span>" : $"<span style=\"color:#2563eb\">{T(lang, "New")}</span>";
                var up = pct >= 0;
                var color = Math.Abs(pct) < 0.5 ? "#71717a" : (up == upIsGood) ? "#16a34a" : "#dc2626";
                var arrow = Math.Abs(pct) < 0.5 ? "■" : up ? "▲" : "▼";
                return $"<span style=\"color:{color}\">{arrow} {Math.Abs(pct).ToString("0.#", Inv)}%</span>";
            }

            string Tile(string label, string value, string delta) =>
                $"<td width=\"33%\" valign=\"top\" style=\"padding:6px\"><div style=\"border:1px solid #e4e4e7;border-radius:10px;padding:14px 16px;background:#ffffff\">" +
                $"<div style=\"font-size:12px;color:#71717a\">{H(label)}</div>" +
                $"<div style=\"font-size:20px;font-weight:700;color:#18181b;margin-top:4px\">{value}</div>" +
                (delta != null ? $"<div style=\"font-size:12px;margin-top:4px\">{delta}</div>" : "") +
                "</div></td>";

            string Table(string title, string c1, string c2, List<DashboardReportBuilder.Row> rows)
            {
                var t = new StringBuilder();
                t.Append($"<tr><td style=\"padding:18px 6px 6px;font-size:14px;font-weight:600;color:#18181b\">{H(title)}</td></tr>");
                t.Append("<tr><td style=\"padding:0 6px\"><table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"border:1px solid #e4e4e7;border-radius:10px;border-collapse:separate;overflow:hidden;font-size:13px\">");
                t.Append($"<tr style=\"background:#f4f4f5;color:#71717a;font-size:12px\"><td style=\"padding:8px 12px;text-align:{align}\">{H(c1)}</td>");
                t.Append($"<td style=\"padding:8px 12px;text-align:{end};width:90px\">{H(c2)}</td></tr>");
                if (rows.Count == 0)
                    t.Append($"<tr><td colspan=\"2\" style=\"padding:12px;color:#a1a1aa\">{T(lang, "NoData")}</td></tr>");
                foreach (var r in rows)
                {
                    t.Append($"<tr><td style=\"padding:8px 12px;border-top:1px solid #f4f4f5;color:#18181b\">{H(r.Label)}</td>");
                    t.Append($"<td style=\"padding:8px 12px;border-top:1px solid #f4f4f5;text-align:{end};color:#18181b;font-weight:600\">{Num(r.Count)}</td></tr>");
                }
                t.Append("</table></td></tr>");
                return t.ToString();
            }

            sb.Append($"<!doctype html><html lang=\"{(rtl ? "ar" : "en")}\" dir=\"{(rtl ? "rtl" : "ltr")}\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>{H(reportName)}</title></head>");
            sb.Append($"<body style=\"margin:0;padding:0;background:#f4f4f5;font-family:-apple-system,'Segoe UI',Roboto,Tahoma,Arial,sans-serif;direction:{(rtl ? "rtl" : "ltr")}\">");
            sb.Append($"<div style=\"display:none;max-height:0;overflow:hidden\">{H(T(lang, "NewUsers"))} {Num(d.NewUsers.Value)} · {H(T(lang, "SignIns"))} {Num(d.SignIns.Value)} · {H(range)}</div>");
            sb.Append("<table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"background:#f4f4f5\"><tr><td align=\"center\" style=\"padding:24px 12px\">");
            sb.Append($"<table width=\"640\" cellpadding=\"0\" cellspacing=\"0\" style=\"max-width:640px;width:100%;text-align:{align}\">");

            // header
            sb.Append("<tr><td style=\"padding:0 6px 14px\"><table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>");
            sb.Append($"<td style=\"font-size:13px;font-weight:600;color:#2563eb;letter-spacing:.2px\">{H(appName)}</td>");
            sb.Append($"<td style=\"text-align:{end};font-size:12px;color:#71717a\">{H(T(lang, "Generated"))} {ToLocal(d.GeneratedUtc, zone).ToString("d MMM yyyy, HH:mm", Inv)}</td>");
            sb.Append("</tr></table></td></tr>");
            sb.Append($"<tr><td style=\"padding:0 6px\"><div style=\"font-size:22px;font-weight:700;color:#18181b\">{H(reportName)}</div>");
            sb.Append($"<div style=\"font-size:14px;color:#52525b;margin-top:4px\">{H(range)} <span style=\"color:#a1a1aa\">· {H(T(lang, "VsPrev"))}</span></div></td></tr>");

            // KPI tiles
            sb.Append("<tr><td style=\"padding-top:12px\"><table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\"><tr>");
            sb.Append(Tile(T(lang, "NewUsers"), Num(d.NewUsers.Value), Delta(d.NewUsers)));
            sb.Append(Tile(T(lang, "ActiveUsers"), Num(d.ActiveUsers.Value), Delta(d.ActiveUsers)));
            sb.Append(Tile(T(lang, "SignIns"), Num(d.SignIns.Value), Delta(d.SignIns)));
            sb.Append("</tr><tr>");
            sb.Append(Tile(T(lang, "FailedSignIns"), Num(d.FailedSignIns.Value), Delta(d.FailedSignIns, upIsGood: false)));
            sb.Append(Tile(T(lang, "AuditChanges"), Num(d.AuditChanges.Value), Delta(d.AuditChanges)));
            sb.Append("<td width=\"33%\"></td>");
            sb.Append("</tr></table></td></tr>");

            // right now
            sb.Append($"<tr><td style=\"padding:14px 6px 6px;font-size:14px;font-weight:600;color:#18181b\">{H(T(lang, "RightNow"))}</td></tr>");
            sb.Append("<tr><td style=\"padding:0 6px\"><table width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" style=\"border:1px solid #e4e4e7;border-radius:10px;background:#ffffff;font-size:13px\">");
            void Line(string label, string value, string color, bool first = false) =>
                sb.Append($"<tr><td style=\"padding:10px 14px;{(first ? "" : "border-top:1px solid #f4f4f5;")}color:#3f3f46\">{H(label)}</td><td style=\"padding:10px 14px;{(first ? "" : "border-top:1px solid #f4f4f5;")}text-align:{end};font-weight:700;color:{color}\">{value}</td></tr>");
            Line(T(lang, "TotalUsers"), Num(d.TotalUsers), "#18181b", true);
            Line(T(lang, "ActiveSessions"), Num(d.ActiveSessions), "#18181b");
            Line(T(lang, "DisabledUsers"), Num(d.DisabledUsers), d.DisabledUsers > 0 ? "#d97706" : "#18181b");
            sb.Append("</table></td></tr>");

            sb.Append(Table(T(lang, "UsersByRole"), T(lang, "Role"), T(lang, "Count"), d.UsersByRole));
            sb.Append(Table(T(lang, "SignInsByResult"), T(lang, "Result"), T(lang, "Count"), d.SignInsByResult));
            sb.Append(Table(T(lang, "TopChanged"), T(lang, "Table"), T(lang, "Count"), d.TopChangedEntities.Take(5).ToList()));

            if (excelAttached)
                sb.Append($"<tr><td style=\"padding:16px 6px 0;font-size:13px;color:#52525b\">📎 {H(T(lang, "Attached"))}</td></tr>");
            if (!string.IsNullOrWhiteSpace(dashboardUrl))
                sb.Append($"<tr><td style=\"padding:18px 6px 0\"><a href=\"{H(dashboardUrl)}\" style=\"display:inline-block;background:#2563eb;color:#ffffff;text-decoration:none;font-size:14px;font-weight:600;padding:10px 18px;border-radius:8px\">{H(T(lang, "Open"))}</a></td></tr>");

            sb.Append($"<tr><td style=\"padding:24px 6px 0;font-size:11.5px;line-height:1.5;color:#a1a1aa\">{H(string.Format(T(lang, "Footer"), reportName))}</td></tr>");
            sb.Append("</table></td></tr></table></body></html>");
            return sb.ToString();
        }

        // ------------------------------------------------------------------ Excel
        // Cell styles in styles.xml: 0 normal, 1 header, 2 money, 3 date-time, 4 title, 5 integer, 6 percent
        public record Cell(object Value, int Style = 0);

        public class Sheet
        {
            public string Name;
            public double[] Widths;
            public List<List<Cell>> Rows = new();
            public int FreezeRow;
        }

        public static byte[] Workbook(DashboardReportBuilder.Data d, string reportName, string lang, DateTimeZone zone)
        {
            var range = RangeText(d.FromUtc, d.ToUtc, zone, lang);
            var sheets = new List<Sheet>();

            // Summary
            var s = new Sheet { Name = T(lang, "Summary"), Widths = new double[] { 30, 18, 18, 12 } };
            s.Rows.Add(new() { new(reportName, 4) });
            s.Rows.Add(new() { new($"{T(lang, "Period")}: {range}") });
            s.Rows.Add(new());
            s.Rows.Add(new() { new(T(lang, "Metric"), 1), new(T(lang, "ThisPeriod"), 1), new(T(lang, "PrevPeriod"), 1), new(T(lang, "Change"), 1) });
            void Kpi(string key, DashboardReportBuilder.Metric m) =>
                s.Rows.Add(new() { new(T(lang, key)), new(m.Value, 5), new(m.Previous, 5), new(m.ChangePct is double p ? p / 100.0 : null, 6) });
            Kpi("NewUsers", d.NewUsers);
            Kpi("ActiveUsers", d.ActiveUsers);
            Kpi("SignIns", d.SignIns);
            Kpi("FailedSignIns", d.FailedSignIns);
            Kpi("AuditChanges", d.AuditChanges);
            s.Rows.Add(new());
            s.Rows.Add(new() { new(T(lang, "RightNow"), 1), new("", 1) });
            s.Rows.Add(new() { new(T(lang, "TotalUsers")), new((decimal)d.TotalUsers, 5) });
            s.Rows.Add(new() { new(T(lang, "ActiveSessions")), new((decimal)d.ActiveSessions, 5) });
            s.Rows.Add(new() { new(T(lang, "DisabledUsers")), new((decimal)d.DisabledUsers, 5) });
            sheets.Add(s);

            // New users
            var u = new Sheet { Name = T(lang, "NewUserList"), FreezeRow = 1, Widths = new double[] { 18, 26, 30, 18, 20 } };
            u.Rows.Add(new() { new(T(lang, "Date"), 1), new(T(lang, "Name"), 1), new(T(lang, "Email"), 1), new(T(lang, "Phone"), 1), new(T(lang, "Roles"), 1) });
            foreach (var l in d.NewUserLines)
                u.Rows.Add(new() { new(ToLocal(l.DateUtc, zone), 3), new(l.Name), new(l.Email), new(l.Phone), new(l.Roles) });
            sheets.Add(u);

            // Failed sign-ins
            var f = new Sheet { Name = T(lang, "FailedList"), FreezeRow = 1, Widths = new double[] { 18, 26, 14, 30, 16, 30 } };
            f.Rows.Add(new() { new(T(lang, "Date"), 1), new(T(lang, "User"), 1), new(T(lang, "Result"), 1), new(T(lang, "Reason"), 1), new(T(lang, "Ip"), 1), new(T(lang, "Device"), 1) });
            foreach (var l in d.FailedSignInLines)
                f.Rows.Add(new() { new(ToLocal(l.DateUtc, zone), 3), new(l.UserName), new(l.Result), new(l.Reason), new(l.IpAddress), new(l.Device) });
            sheets.Add(f);

            // Breakdown
            var b = new Sheet { Name = T(lang, "Breakdown"), Widths = new double[] { 34, 12 } };
            void Block(string title, string c1, List<DashboardReportBuilder.Row> rows)
            {
                if (b.Rows.Count > 0) b.Rows.Add(new());
                b.Rows.Add(new() { new(title, 4) });
                b.Rows.Add(new() { new(c1, 1), new(T(lang, "Count"), 1) });
                foreach (var r in rows) b.Rows.Add(new() { new(r.Label), new((decimal)r.Count, 5) });
            }
            Block(T(lang, "UsersByRole"), T(lang, "Role"), d.UsersByRole);
            Block(T(lang, "SignInsByResult"), T(lang, "Result"), d.SignInsByResult);
            Block(T(lang, "TopChanged"), T(lang, "Table"), d.TopChangedEntities);
            sheets.Add(b);

            return WriteXlsx(sheets, IsAr(lang));
        }

        private static string Col(int i)
        {
            var s = "";
            for (i++; i > 0; i = (i - 1) / 26) s = (char)('A' + (i - 1) % 26) + s;
            return s;
        }

        private static string X(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            // drop characters XML 1.0 does not allow
            var clean = new string(s.Where(c => c == '\t' || c == '\n' || c == '\r' || c >= ' ').ToArray());
            return SecurityElement.Escape(clean);
        }

        public static byte[] WriteXlsx(List<Sheet> sheets, bool rtl)
        {
            using var ms = new MemoryStream();
            using (var zip = new ZipArchive(ms, ZipArchiveMode.Create, true))
            {
                void Add(string path, string xml)
                {
                    var e = zip.CreateEntry(path, CompressionLevel.Optimal);
                    using var w = new StreamWriter(e.Open(), new UTF8Encoding(false));
                    w.Write(xml);
                }

                var ct = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Types xmlns=\"http://schemas.openxmlformats.org/package/2006/content-types\">" +
                    "<Default Extension=\"rels\" ContentType=\"application/vnd.openxmlformats-package.relationships+xml\"/><Default Extension=\"xml\" ContentType=\"application/xml\"/>" +
                    "<Override PartName=\"/xl/workbook.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml\"/>" +
                    "<Override PartName=\"/xl/styles.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml\"/>");
                for (int i = 0; i < sheets.Count; i++)
                    ct.Append($"<Override PartName=\"/xl/worksheets/sheet{i + 1}.xml\" ContentType=\"application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml\"/>");
                ct.Append("</Types>");
                Add("[Content_Types].xml", ct.ToString());

                Add("_rels/.rels", "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">" +
                    "<Relationship Id=\"rId1\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument\" Target=\"xl/workbook.xml\"/></Relationships>");

                var wb = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><workbook xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\" xmlns:r=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships\"><sheets>");
                var rels = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><Relationships xmlns=\"http://schemas.openxmlformats.org/package/2006/relationships\">");
                for (int i = 0; i < sheets.Count; i++)
                {
                    var name = new string(sheets[i].Name.Where(c => !"[]:*?/\\".Contains(c)).ToArray());
                    if (name.Length > 31) name = name[..31];
                    wb.Append($"<sheet name=\"{X(name)}\" sheetId=\"{i + 1}\" r:id=\"rId{i + 1}\"/>");
                    rels.Append($"<Relationship Id=\"rId{i + 1}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet\" Target=\"worksheets/sheet{i + 1}.xml\"/>");
                }
                rels.Append($"<Relationship Id=\"rId{sheets.Count + 1}\" Type=\"http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles\" Target=\"styles.xml\"/></Relationships>");
                wb.Append("</sheets></workbook>");
                Add("xl/workbook.xml", wb.ToString());
                Add("xl/_rels/workbook.xml.rels", rels.ToString());

                Add("xl/styles.xml", "<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><styleSheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">" +
                    "<numFmts count=\"3\"><numFmt numFmtId=\"164\" formatCode=\"&quot;$&quot;#,##0.00;[Red]-&quot;$&quot;#,##0.00\"/><numFmt numFmtId=\"165\" formatCode=\"yyyy-mm-dd hh:mm\"/><numFmt numFmtId=\"166\" formatCode=\"+0.0%;[Red]-0.0%;0.0%\"/></numFmts>" +
                    "<fonts count=\"3\"><font><sz val=\"11\"/><name val=\"Calibri\"/></font><font><b/><sz val=\"11\"/><color rgb=\"FF3F3F46\"/><name val=\"Calibri\"/></font><font><b/><sz val=\"14\"/><name val=\"Calibri\"/></font></fonts>" +
                    "<fills count=\"3\"><fill><patternFill patternType=\"none\"/></fill><fill><patternFill patternType=\"gray125\"/></fill><fill><patternFill patternType=\"solid\"><fgColor rgb=\"FFF4F4F5\"/><bgColor indexed=\"64\"/></patternFill></fill></fills>" +
                    "<borders count=\"2\"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style=\"thin\"><color rgb=\"FFD4D4D8\"/></bottom><diagonal/></border></borders>" +
                    "<cellStyleXfs count=\"1\"><xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\"/></cellStyleXfs>" +
                    "<cellXfs count=\"7\">" +
                    "<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\"/>" +
                    "<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"1\" xfId=\"0\" applyFont=\"1\" applyFill=\"1\" applyBorder=\"1\"/>" +
                    "<xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/>" +
                    "<xf numFmtId=\"165\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/>" +
                    "<xf numFmtId=\"0\" fontId=\"2\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyFont=\"1\"/>" +
                    "<xf numFmtId=\"3\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/>" +
                    "<xf numFmtId=\"166\" fontId=\"0\" fillId=\"0\" borderId=\"0\" xfId=\"0\" applyNumberFormat=\"1\"/>" +
                    "</cellXfs></styleSheet>");

                for (int i = 0; i < sheets.Count; i++)
                {
                    var sh = sheets[i];
                    var x = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?><worksheet xmlns=\"http://schemas.openxmlformats.org/spreadsheetml/2006/main\">");
                    x.Append($"<sheetViews><sheetView workbookViewId=\"0\"{(rtl ? " rightToLeft=\"1\"" : "")}{(i == 0 ? " tabSelected=\"1\"" : "")}>");
                    if (sh.FreezeRow > 0)
                        x.Append($"<pane ySplit=\"{sh.FreezeRow}\" topLeftCell=\"A{sh.FreezeRow + 1}\" activePane=\"bottomLeft\" state=\"frozen\"/>");
                    x.Append("</sheetView></sheetViews>");
                    if (sh.Widths?.Length > 0)
                    {
                        x.Append("<cols>");
                        for (int c = 0; c < sh.Widths.Length; c++) x.Append($"<col min=\"{c + 1}\" max=\"{c + 1}\" width=\"{sh.Widths[c].ToString(Inv)}\" customWidth=\"1\"/>");
                        x.Append("</cols>");
                    }
                    x.Append("<sheetData>");
                    for (int r = 0; r < sh.Rows.Count; r++)
                    {
                        x.Append($"<row r=\"{r + 1}\">");
                        for (int c = 0; c < sh.Rows[r].Count; c++)
                        {
                            var cell = sh.Rows[r][c];
                            var refName = Col(c) + (r + 1);
                            var st = cell.Style > 0 ? $" s=\"{cell.Style}\"" : "";
                            switch (cell.Value)
                            {
                                case null:
                                    if (cell.Style > 0) x.Append($"<c r=\"{refName}\"{st}/>");
                                    break;
                                case decimal m:
                                    x.Append($"<c r=\"{refName}\"{st}><v>{m.ToString(Inv)}</v></c>");
                                    break;
                                case double db:
                                    x.Append($"<c r=\"{refName}\"{st}><v>{db.ToString("R", Inv)}</v></c>");
                                    break;
                                case DateTime dt:
                                    x.Append($"<c r=\"{refName}\"{st}><v>{dt.ToOADate().ToString("R", Inv)}</v></c>");
                                    break;
                                default:
                                    x.Append($"<c r=\"{refName}\"{st} t=\"inlineStr\"><is><t xml:space=\"preserve\">{X(cell.Value.ToString())}</t></is></c>");
                                    break;
                            }
                        }
                        x.Append("</row>");
                    }
                    x.Append("</sheetData>");
                    x.Append("</worksheet>");
                    Add($"xl/worksheets/sheet{i + 1}.xml", x.ToString());
                }
            }
            return ms.ToArray();
        }
    }
}
