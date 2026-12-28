"use client";

import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  CalendarDays,
  Check,
  ChevronRight,
  CircleAlert,
  Clock3,
  Download,
  Eye,
  EyeOff,
  LayoutDashboard,
  LoaderCircle,
  LogOut,
  RefreshCw,
  ShieldCheck,
  ShoppingCart,
  UserPlus,
  Users,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { getSupabaseClient } from "@/lib/supabase";

type Section = "Overview" | "Signups" | "Workspaces" | "Transactions" | "Activity";

interface PlatformMetrics {
  registeredUsers: number;
  signupsToday: number;
  signupsLast7Days: number;
  signupsLast30Days: number;
  activeUsers7Days: number;
  activeUsers30Days: number;
  onboardedUsers: number;
  workspacesTotal: number;
  workspacesActive: number;
  workspacesLast30Days: number;
  transactionsTotal: number;
  transactionsToday: number;
  transactionsLast30Days: number;
}

interface DailyActivity {
  date: string;
  signups: number;
  workspaces: number;
  transactions: number;
}

interface AnalyticsResponse {
  metrics: PlatformMetrics;
  daily: DailyActivity[];
  generatedAt: string;
  databaseStatus: string;
}

const emptyMetrics: PlatformMetrics = {
  registeredUsers: 0,
  signupsToday: 0,
  signupsLast7Days: 0,
  signupsLast30Days: 0,
  activeUsers7Days: 0,
  activeUsers30Days: 0,
  onboardedUsers: 0,
  workspacesTotal: 0,
  workspacesActive: 0,
  workspacesLast30Days: 0,
  transactionsTotal: 0,
  transactionsToday: 0,
  transactionsLast30Days: 0,
};

const navigation: { name: Section; icon: typeof LayoutDashboard; hint: string }[] = [
  { name: "Overview", icon: LayoutDashboard, hint: "Platform summary" },
  { name: "Signups", icon: UserPlus, hint: "New account activity" },
  { name: "Workspaces", icon: Building2, hint: "Business adoption" },
  { name: "Transactions", icon: ShoppingCart, hint: "Ledger usage" },
  { name: "Activity", icon: Activity, hint: "Daily platform pulse" },
];

const numberFormat = new Intl.NumberFormat("en-NG");
const formatNumber = (value: number) => numberFormat.format(value);
const formatDate = (date: string) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${date}T00:00:00Z`));

export default function Home() {
  const supabase = useMemo(() => getSupabaseClient(), []);
  const [section, setSection] = useState<Section>("Overview");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(!supabase);
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [authenticating, setAuthenticating] = useState(false);
  const [error, setError] = useState(
    supabase ? "" : "Supabase is not configured. Add the public URL and anon key to your local environment."
  );
  const [period, setPeriod] = useState<7 | 30>(30);

  const loadAnalytics = useCallback(async () => {
    if (!supabase) {
      setError("Supabase is not configured. Add the public URL and anon key to your local environment.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session?.access_token) {
        setSignedIn(false);
        setData(null);
        return;
      }

      const response = await fetch("/api/admin/analytics", {
        headers: { Authorization: `Bearer ${session.access_token}` },
        cache: "no-store",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        if (response.status === 401) {
          await supabase.auth.signOut();
          setSignedIn(false);
          throw new Error(body.error || "Your session has expired. Sign in again.");
        }
        if (response.status === 403) {
          throw new Error("This account does not have platform administrator access.");
        }
        throw new Error(body.error || `Dashboard request failed (${response.status}).`);
      }

      const result = await response.json() as AnalyticsResponse;
      setData(result);
      setSignedIn(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load platform analytics.");
      setData(null);
    } finally {
      setLoading(false);
      setAuthReady(true);
    }
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data: { session } }: { data: { session: Session | null } }) => {
      if (session) void loadAnalytics();
      else setAuthReady(true);
    }).catch((caught: unknown) => {
      setError(caught instanceof Error ? caught.message : "Could not read the sign-in session.");
      setAuthReady(true);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: AuthChangeEvent, session: Session | null) => {
      setSignedIn(Boolean(session));
      if (session) void loadAnalytics();
      else setData(null);
    });
    return () => subscription.unsubscribe();
  }, [loadAnalytics, supabase]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setAuthenticating(true);
    setError("");
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setAuthenticating(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }
    setPassword("");
    await loadAnalytics();
  }

  async function signOut() {
    const { error: signOutError } = await supabase?.auth.signOut() ?? { error: null };
    if (signOutError) {
      setError(signOutError.message);
      return;
    }
    setData(null);
    setSignedIn(false);
  }

  const daily = useMemo(() => (data?.daily ?? []).slice(-period), [data, period]);
  const metrics = data?.metrics ?? emptyMetrics;
  const pageCopy: Record<Section, string> = {
    Overview: "A live, aggregate view of how RIA Ledger is growing and being used.",
    Signups: "Account creation trends across the platform. No personal account details are shown.",
    Workspaces: "Business onboarding and active workspace totals across the platform.",
    Transactions: "Non-voided sales order volume recorded in the ledger.",
    Activity: "Day-by-day platform activity for the selected reporting window.",
  };

  if (!authReady && !signedIn) {
    return <main className="loading-screen"><LoaderCircle className="spin" size={24} /><span>Checking secure session…</span></main>;
  }

  if (!signedIn || !data) {
    return (
      <main className="auth-page">
        <div className="auth-glow" />
        <section className="auth-card">
          <div className="brand-lockup">
            <div className="brand-mark">R</div>
            <div><strong>RIA Ledger</strong><span>Platform operations</span></div>
          </div>
          <div className="auth-title">
            <span className="eyebrow">Private control room</span>
            <h1>Platform overview</h1>
            <p>Sign in with an authorized platform administrator account to continue.</p>
          </div>
          <form onSubmit={signIn} className="auth-form">
            <label>Email address<input autoComplete="username" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" /></label>
            <label>
              Password
              <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
                <input
                  autoComplete="current-password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Your password"
                  style={{ width: "100%", paddingRight: 38 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  style={{ position: "absolute", right: 10, background: "transparent", border: 0, cursor: "pointer", color: "#67756f", display: "inline-flex" }}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>
            {error && <div className="alert error-alert" role="alert"><CircleAlert size={16} />{error}</div>}
            <button type="submit" className="primary-button" disabled={authenticating || !supabase}>
              {authenticating ? <LoaderCircle className="spin" size={16} /> : <ShieldCheck size={16} />}
              {authenticating ? "Verifying access…" : "Secure sign in"}
            </button>
          </form>
          <div className="auth-note"><ShieldCheck size={15} /><span>Admin access is verified server-side. Only aggregate platform metrics are returned.</span></div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand-lockup sidebar-brand" href="#" onClick={(event) => { event.preventDefault(); setSection("Overview"); }}>
          <div className="brand-mark">R</div>
          <div><strong>RIA Ledger</strong><span>Platform console</span></div>
        </a>
        <div className="nav-label">OPERATIONS</div>
        <nav className="side-nav" aria-label="Platform sections">
          {navigation.map(({ name, icon: Icon, hint }) => (
            <button key={name} type="button" className={`nav-item ${section === name ? "active" : ""}`} onClick={() => setSection(name)} aria-current={section === name ? "page" : undefined}>
              <Icon size={17} strokeWidth={1.8} /><span>{name}</span><small>{hint}</small>
              {section === name && <ChevronRight className="nav-chevron" size={15} />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-chip"><ShieldCheck size={15} /><span>Aggregate data only<br /><b>No user roster exposed</b></span></div>
          <button type="button" className="signout-button" onClick={() => void signOut()}><LogOut size={16} />Sign out</button>
        </div>
      </aside>

      <section className="main-area">
        <header className="topbar">
          <div className="breadcrumb"><span>Platform</span><ChevronRight size={14} /><b>{section}</b></div>
          <div className="topbar-actions">
            <span className="secure-badge"><span />Secure admin session</span>
            <button type="button" className="icon-button" aria-label="Refresh dashboard" onClick={() => void loadAnalytics()} disabled={loading}><RefreshCw className={loading ? "spin" : ""} size={16} /></button>
            <button type="button" className="top-signout" onClick={() => void signOut()}><LogOut size={15} /><span>Sign out</span></button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div><div className="eyebrow">RIA LEDGER / OPERATIONS</div><h1>{section === "Overview" ? "Platform overview" : section}</h1><p>{pageCopy[section]}</p></div>
            <div className="updated-note"><span className={`health-dot ${data.databaseStatus === "connected" ? "" : "bad"}`} /><div><b>{data.databaseStatus === "connected" ? "Data connected" : "Data unavailable"}</b><span>Updated {new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit" }).format(new Date(data.generatedAt))}</span></div></div>
          </div>

          {error && <div className="alert error-alert page-alert" role="alert"><CircleAlert size={16} />{error}<button type="button" onClick={() => void loadAnalytics()}>Try again</button></div>}

          <div className="period-row">
            <div className="period-caption"><CalendarDays size={15} /><span>Daily activity</span><span className="period-subtitle">UTC</span></div>
            <div className="segmented" aria-label="Activity period">
              <button type="button" className={period === 7 ? "selected" : ""} onClick={() => setPeriod(7)}>7 days</button>
              <button type="button" className={period === 30 ? "selected" : ""} onClick={() => setPeriod(30)}>30 days</button>
            </div>
          </div>

          {section === "Overview" && (
            <>
              <MetricGrid metrics={metrics} />
              <ChartPanel daily={daily} period={period} />
              <DailyTable daily={daily.slice(-7)} />
            </>
          )}
          {section === "Signups" && (
            <>
              <MetricGrid metrics={metrics} only={["signupsToday", "signupsLast7Days", "signupsLast30Days", "registeredUsers", "activeUsers7Days", "activeUsers30Days", "onboardedUsers"]} />
              <ChartPanel daily={daily} period={period} series="signups" />
              <DailyTable daily={daily} only="signups" />
            </>
          )}
          {section === "Workspaces" && (
            <>
              <MetricGrid metrics={metrics} only={["workspacesActive", "workspacesTotal", "workspacesLast30Days"]} />
              <ChartPanel daily={daily} period={period} series="workspaces" />
              <DailyTable daily={daily} only="workspaces" />
            </>
          )}
          {section === "Transactions" && (
            <>
              <MetricGrid metrics={metrics} only={["transactionsToday", "transactionsLast30Days", "transactionsTotal"]} />
              <ChartPanel daily={daily} period={period} series="transactions" />
              <DailyTable daily={daily} only="transactions" />
            </>
          )}
          {section === "Activity" && (
            <>
              <MetricGrid metrics={metrics} only={["signupsLast30Days", "workspacesLast30Days", "transactionsLast30Days"]} />
              <ChartPanel daily={daily} period={period} />
              <DailyTable daily={daily} />
            </>
          )}

          <footer className="page-footer"><span><Clock3 size={14} />Metrics refresh when you open or refresh the dashboard.</span><span>Private · Aggregate-only</span></footer>
        </div>
      </section>
    </main>
  );
}

function MetricGrid({ metrics, only }: { metrics: PlatformMetrics; only?: (keyof PlatformMetrics)[] }) {
  const activationPct =
    metrics.registeredUsers > 0
      ? Math.round(((metrics.onboardedUsers || 0) / metrics.registeredUsers) * 100)
      : 0;
  const cards: { key: keyof PlatformMetrics; label: string; caption: string; icon: typeof Users; tint: string }[] = [
    { key: "registeredUsers", label: "Registered users", caption: "All registered accounts", icon: Users, tint: "teal" },
    { key: "activeUsers7Days", label: "Active users · 7 days", caption: "Users active in last 7 days", icon: Activity, tint: "teal" },
    { key: "activeUsers30Days", label: "Active users · 30 days", caption: "Monthly active users (MAU)", icon: Activity, tint: "blue" },
    { key: "onboardedUsers", label: "Onboarded users", caption: `${activationPct}% workspace activation`, icon: Check, tint: "violet" },
    { key: "signupsToday", label: "Signups today", caption: "New accounts · today", icon: UserPlus, tint: "blue" },
    { key: "signupsLast7Days", label: "Signups · 7 days", caption: "New accounts · last 7 days", icon: ArrowUpRight, tint: "violet" },
    { key: "signupsLast30Days", label: "Signups · 30 days", caption: "New accounts · last 30 days", icon: UserPlus, tint: "gold" },
    { key: "workspacesActive", label: "Active workspaces", caption: "Currently enabled businesses", icon: Building2, tint: "teal" },
    { key: "workspacesTotal", label: "Total workspaces", caption: "All created businesses", icon: Building2, tint: "blue" },
    { key: "workspacesLast30Days", label: "Workspaces · 30 days", caption: "New businesses · last 30 days", icon: ArrowUpRight, tint: "violet" },
    { key: "transactionsToday", label: "Orders today", caption: "Non-voided sales orders", icon: ShoppingCart, tint: "gold" },
    { key: "transactionsLast30Days", label: "Orders · 30 days", caption: "Non-voided sales orders", icon: ShoppingCart, tint: "blue" },
    { key: "transactionsTotal", label: "Orders all time", caption: "Non-voided sales orders", icon: ShoppingCart, tint: "teal" },
  ];
  const shown = only ? cards.filter((card) => only.includes(card.key)) : cards;

  return <section className="metric-grid" aria-label="Platform metrics">
    {shown.map(({ key, label, caption, icon: Icon, tint }) => (
      <article className="metric-card" key={key}>
        <div className="metric-head"><span>{label}</span><span className={`metric-icon ${tint}`}><Icon size={17} /></span></div>
        <strong>{formatNumber(metrics[key])}</strong>
        <div className="metric-caption"><span>{caption}</span><span className="metric-mark"><Check size={12} /> Live</span></div>
      </article>
    ))}
  </section>;
}

function ChartPanel({ daily, period, series }: { daily: DailyActivity[]; period: number; series?: keyof Omit<DailyActivity, "date"> }) {
  const names: Record<keyof Omit<DailyActivity, "date">, string> = {
    signups: "Signups",
    workspaces: "Workspaces",
    transactions: "Transactions",
  };
  const chartSeries = series ? [series] : ["signups", "workspaces", "transactions"] as const;
  const colors: Record<keyof Omit<DailyActivity, "date">, string> = {
    signups: "#148477",
    workspaces: "#6588d6",
    transactions: "#d7a348",
  };

  return <section className="panel chart-panel">
    <div className="panel-heading"><div><span className="section-kicker">TREND</span><h2>{series ? `${names[series]} over time` : "Daily platform activity"}</h2><p>Daily totals · last {period} days</p></div>
      <div className="chart-legend">{chartSeries.map((key) => <span key={key}><i style={{ backgroundColor: colors[key] }} />{names[key]}</span>)}</div>
    </div>
    {daily.length === 0 ? <EmptyState /> : (
      <div className="chart-wrap">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={daily} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
            <defs>{chartSeries.map((key) => <linearGradient key={key} id={`fill-${key}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={colors[key]} stopOpacity={0.16} /><stop offset="95%" stopColor={colors[key]} stopOpacity={0} /></linearGradient>)}</defs>
            <CartesianGrid vertical={false} stroke="#ecebe7" />
            <XAxis dataKey="date" tickFormatter={formatDate} tickLine={false} axisLine={false} tick={{ fill: "#87918f", fontSize: 11 }} minTickGap={35} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: "#87918f", fontSize: 11 }} />
            <Tooltip labelFormatter={(value) => formatDate(String(value))} contentStyle={{ border: "1px solid #e8e8e4", borderRadius: 9, boxShadow: "0 6px 24px #17211f12" }} />
            {chartSeries.map((key) => <Area key={key} type="monotone" dataKey={key} name={names[key]} stroke={colors[key]} strokeWidth={2.2} fill={`url(#fill-${key})`} activeDot={{ r: 4, strokeWidth: 0 }} />)}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    )}
  </section>;
}

function DailyTable({ daily, only }: { daily: DailyActivity[]; only?: keyof Omit<DailyActivity, "date"> }) {
  const keys = only ? [only] : ["signups", "workspaces", "transactions"] as const;
  const labels: Record<keyof Omit<DailyActivity, "date">, string> = { signups: "Signups", workspaces: "Workspaces", transactions: "Orders" };

  function downloadCsv() {
    const header = ["date", ...keys].join(",");
    const rows = [...daily].reverse().map((r) => [r.date, ...keys.map((k) => r[k])].join(","));
    const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ria-platform-analytics-${only || "all"}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return <section className="panel table-panel">
    <div className="panel-heading table-heading" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><span className="section-kicker">DAILY BREAKDOWN</span><h2>Recent activity</h2><p>Counts only. No account-level activity is collected here.</p></div>
      {daily.length > 0 && (
        <button type="button" className="top-signout" onClick={downloadCsv}>
          <Download size={14} /><span>Export CSV</span>
        </button>
      )}
    </div>
    {daily.length === 0 ? <EmptyState /> : <div className="table-scroll"><table><thead><tr><th>Date (UTC)</th>{keys.map((key) => <th key={key}>{labels[key]}</th>)}</tr></thead><tbody>
      {[...daily].reverse().map((row) => <tr key={row.date}><td><b>{formatDate(row.date)}</b><span className="full-date">{row.date}</span></td>{keys.map((key) => <td key={key}>{formatNumber(row[key])}</td>)}</tr>)}
    </tbody></table></div>}
  </section>;
}

function EmptyState() {
  return <div className="empty-chart"><ArrowDownRight size={18} /><span>No activity recorded in this period.</span></div>;
}
