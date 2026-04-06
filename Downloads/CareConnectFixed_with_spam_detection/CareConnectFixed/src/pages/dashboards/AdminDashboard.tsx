import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import {
  Heart,
  Users,
  CheckCircle,
  FileText,
  Building2,
  AlertTriangle,
  Info,
  X,
  Shield,
  ClipboardList,
  Activity,
  ScrollText,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { adminAPI, careAPI, orphanAPI, ngoAPI } from "@/services/api";
import { useToast } from "@/hooks/use-toast";
import DashboardHeader from "@/components/DashboardHeader";

const container = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};
const item = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0 },
};

const statusColors: Record<string, string> = {
  pending: "bg-yellow-100 text-yellow-700",
  approved: "bg-blue-100 text-blue-700",
  rejected: "bg-red-100 text-red-700",
  assigned: "bg-purple-100 text-purple-700",
  completed: "bg-green-100 text-green-700",
};

const priorityColors: Record<string, string> = {
  SEVERE: "bg-red-600 text-white",
  HIGH:   "bg-orange-500 text-white",
  MEDIUM: "bg-yellow-400 text-yellow-900",
  LOW:    "bg-green-100 text-green-800",
};

const priorityIcons: Record<string, string> = {
  SEVERE: "🔴",
  HIGH:   "🟠",
  MEDIUM: "🟡",
  LOW:    "🟢",
};

function MLPriorityBadge({ priority, confidence }: { priority?: string; confidence?: number }) {
  if (!priority) return null;
  const p = priority.toUpperCase();
  const color = priorityColors[p] || "bg-gray-100 text-gray-700";
  const icon  = priorityIcons[p] || "⚪";
  return (
    <span
      title={confidence ? `ML confidence: ${(confidence * 100).toFixed(0)}%` : "ML predicted"}
      className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold ${color}`}
    >
      {icon} {p}
      {confidence ? <span className="opacity-75 font-normal">·{(confidence * 100).toFixed(0)}%</span> : null}
    </span>
  );
}

function SpamBadge({ isSpam, predictedCategory, reason }: { isSpam?: boolean | number; predictedCategory?: string; reason?: string }) {
  if (!isSpam) return null;
  const tooltip = predictedCategory
    ? `AI detected mismatch: description matches "${predictedCategory}" instead.${reason ? " " + reason : ""}`
    : "AI detected a mismatch between selected care type and description.";
  return (
    <span
      title={tooltip}
      className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full font-semibold bg-red-100 text-red-700 border border-red-300 cursor-help"
    >
      ⚠️ Potential spam
    </span>
  );
}

const healthColors: Record<string, string> = {
  good: "bg-green-100 text-green-700",
  fair: "bg-yellow-100 text-yellow-700",
  poor: "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-700",
};

const securityColors: Record<string, string> = {
  failed_login: "bg-red-100 text-red-700",
  suspicious_activity: "bg-orange-100 text-orange-700",
  account_locked: "bg-purple-100 text-purple-700",
  flagged: "bg-yellow-100 text-yellow-700",
};

type Tab = "users" | "care" | "orphan" | "priority" | "wellbeing" | "security" | "consents" | "auditlog";

export default function AdminDashboard() {
  const { toast } = useToast();

  const [pendingUsers, setPendingUsers] = useState<any[]>([]);
  const [pendingCareRequests, setPendingCareRequests] = useState<any[]>([]);
  const [pendingOrphanRequests, setPendingOrphanRequests] = useState<any[]>([]);
  const [approvedCareRequests, setApprovedCareRequests] = useState<any[]>([]);
  const [approvedOrphanRequests, setApprovedOrphanRequests] = useState<any[]>([]);
  const [careRequests, setCareRequests] = useState<any[]>([]);
  const [orphanRequests, setOrphanRequests] = useState<any[]>([]);
  const [ngos, setNgos] = useState<any[]>([]);

  // New sections
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [securityLogs, setSecurityLogs] = useState<any[]>([]);
  const [consents, setConsents] = useState<any[]>([]);
  const [wellBeingLogs, setWellBeingLogs] = useState<any[]>([]);
  const [wellBeingUsers, setWellBeingUsers] = useState<any[]>([]);

  // Well-being form
  const [wbForm, setWbForm] = useState({ userId: "", healthStatus: "good", notes: "" });
  const [wbModal, setWbModal] = useState(false);

  const [tab, setTab] = useState<Tab>("users");
  const [modal, setModal] = useState<any | null>(null);
  const [assignModal, setAssignModal] = useState<any | null>(null);
  const [selectedNgo, setSelectedNgo] = useState<string>("");
  const [assigning, setAssigning] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [
        usersRes,
        carePendingRes,
        orphanPendingRes,
        careApprovedRes,
        orphanApprovedRes,
        careAllRes,
        orphanAllRes,
        ngoRes,
        auditRes,
        securityRes,
        consentsRes,
        wellBeingRes,
        wellBeingUsersRes,
      ] = await Promise.all([
        adminAPI.getPendingUsers(),
        careAPI.pending(),
        orphanAPI.pending(),
        careAPI.approved(),
        orphanAPI.approved(),
        careAPI.all(),
        orphanAPI.all(),
        ngoAPI.getAll(),
        adminAPI.getAuditLogs(),
        adminAPI.getSecurityLogs(),
        adminAPI.getConsents(),
        adminAPI.getWellBeing(),
        adminAPI.getWellBeingUsers(),
      ]);

      // Filter out admin accounts from pending users
      const pending = Array.isArray(usersRes.data) ? usersRes.data : [];
      setPendingUsers(pending.filter((u: any) => u.role !== "admin"));
      setPendingCareRequests(Array.isArray(carePendingRes.data) ? carePendingRes.data : []);
      setPendingOrphanRequests(Array.isArray(orphanPendingRes.data) ? orphanPendingRes.data : []);
      setApprovedCareRequests(Array.isArray(careApprovedRes.data) ? careApprovedRes.data : []);
      setApprovedOrphanRequests(Array.isArray(orphanApprovedRes.data) ? orphanApprovedRes.data : []);
      setCareRequests(Array.isArray(careAllRes.data) ? careAllRes.data : []);
      setOrphanRequests(Array.isArray(orphanAllRes.data) ? orphanAllRes.data : []);
      setNgos(Array.isArray(ngoRes.data) ? ngoRes.data : []);
      setAuditLogs(Array.isArray(auditRes.data) ? auditRes.data : []);
      setSecurityLogs(Array.isArray(securityRes.data) ? securityRes.data : []);
      setConsents(Array.isArray(consentsRes.data) ? consentsRes.data : []);
      setWellBeingLogs(Array.isArray(wellBeingRes.data) ? wellBeingRes.data : []);
      setWellBeingUsers(Array.isArray(wellBeingUsersRes.data) ? wellBeingUsersRes.data : []);
    } catch (err: any) {
      console.error("Failed to load admin dashboard:", err);
      toast({ title: "Failed to load admin data", description: err.response?.data?.message || err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadDashboard(); }, [loadDashboard]);

  const approveUser = async (id: number) => {
    try {
      await adminAPI.approveUser(id);
      toast({ title: "User approved" });
      loadDashboard();
    } catch (err: any) {
      toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    }
  };

  const rejectUser = async (id: number) => {
    try {
      await adminAPI.rejectUser(id);
      toast({ title: "User rejected" });
      loadDashboard();
    } catch (err: any) {
      toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    }
  };

  const handleApproveCareRequest = async (id: number) => {
    try { await careAPI.approve(id); toast({ title: "Approved" }); loadDashboard(); }
    catch (err: any) { toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" }); }
  };

  const handleRejectCareRequest = async (id: number) => {
    try { await careAPI.reject(id); toast({ title: "Rejected" }); loadDashboard(); }
    catch (err: any) { toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" }); }
  };

  const handleRepredictPriority = async (id: number) => {
    try {
      const res = await careAPI.repredict(id);
      toast({ title: `ML Priority updated: ${res.data.priority}`, description: `Confidence: ${(res.data.confidence * 100).toFixed(0)}%` });
      loadDashboard();
    }
    catch (err: any) { toast({ title: "Re-predict failed", description: err.response?.data?.message || err.message, variant: "destructive" }); }
  };

  const handleApproveOrphanRequest = async (id: number) => {
    try { await orphanAPI.approve(id); toast({ title: "Approved" }); loadDashboard(); }
    catch (err: any) { toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" }); }
  };

  const handleRejectOrphanRequest = async (id: number) => {
    try { await orphanAPI.reject(id); toast({ title: "Rejected" }); loadDashboard(); }
    catch (err: any) { toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" }); }
  };

  const assignNgo = async () => {
    if (!assignModal || !selectedNgo) { toast({ title: "Select an NGO first", variant: "destructive" }); return; }
    setAssigning(true);
    try {
      if (assignModal.requestType === "care") {
        await careAPI.assignNgo(assignModal.id, selectedNgo);
        toast({ title: "NGO linked to care request!" });
      } else {
        await orphanAPI.assignNgo(assignModal.id, selectedNgo);
        toast({ title: "NGO linked to orphan request!" });
      }
      setAssignModal(null); setSelectedNgo(""); loadDashboard();
    } catch (err: any) {
      toast({ title: "Failed to assign NGO", description: err.response?.data?.message || err.message, variant: "destructive" });
    } finally { setAssigning(false); }
  };

  const submitWellBeing = async () => {
    if (!wbForm.userId || !wbForm.healthStatus) { toast({ title: "Fill all required fields", variant: "destructive" }); return; }
    try {
      await adminAPI.addWellBeing({ userId: Number(wbForm.userId), healthStatus: wbForm.healthStatus, notes: wbForm.notes });
      toast({ title: "Well-being record added" });
      setWbModal(false); setWbForm({ userId: "", healthStatus: "good", notes: "" }); loadDashboard();
    } catch (err: any) {
      toast({ title: "Failed", description: err.response?.data?.message || err.message, variant: "destructive" });
    }
  };

  const safeSupportTypes = (value: any) => {
    if (Array.isArray(value)) return value;
    if (typeof value === "string") {
      try { const p = JSON.parse(value); if (Array.isArray(p)) return p; } catch { return value.split(",").map((v: string) => v.trim()).filter(Boolean); }
    }
    return [];
  };

  const pendingQueueCount = pendingUsers.length + pendingCareRequests.length + pendingOrphanRequests.length;
  const priorityCount = approvedCareRequests.length + approvedOrphanRequests.length;

  const tabs = [
    { id: "users" as Tab, label: "Pending Users", count: pendingQueueCount, icon: Users },
    { id: "care" as Tab, label: "Care Requests", count: careRequests.length, icon: Heart },
    { id: "orphan" as Tab, label: "Orphan Requests", count: orphanRequests.length, icon: Building2 },
    { id: "priority" as Tab, label: "Priority", count: priorityCount, icon: AlertTriangle },
    { id: "wellbeing" as Tab, label: "Well-being", count: wellBeingLogs.length, icon: Activity },
    { id: "security" as Tab, label: "Security", count: securityLogs.length, icon: Shield },
    { id: "consents" as Tab, label: "Consents", count: consents.length, icon: ClipboardList },
    { id: "auditlog" as Tab, label: "Audit Log", count: auditLogs.length, icon: ScrollText },
  ];

  return (
    <>
      <div className="min-h-screen bg-muted/30">
        <DashboardHeader />
        <div className="container mx-auto p-4 md:p-8 max-w-6xl">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-2xl font-bold font-display text-foreground mb-1">Admin Dashboard</h1>
            <p className="text-muted-foreground text-sm mb-6">Manage users, care requests, and orphan support.</p>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {tabs.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`p-5 rounded-2xl border-2 text-left transition-all ${tab === t.id ? "border-primary bg-primary/5" : "border-border bg-card hover:border-primary/30"}`}
                >
                  <t.icon className={`w-6 h-6 mb-2 ${tab === t.id ? "text-primary" : "text-muted-foreground"}`} />
                  <p className="text-2xl font-bold font-display text-card-foreground">{t.count}</p>
                  <p className="text-sm text-muted-foreground">{t.label}</p>
                </button>
              ))}
            </div>

            {loading && <p className="text-center text-muted-foreground py-8">Loading…</p>}

            {/* ── PENDING USERS ── */}
            {!loading && tab === "users" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-8">
                <h2 className="text-lg font-bold font-display text-foreground">
                  Pending User Approvals <span className="ml-2 text-sm font-normal text-muted-foreground">({pendingQueueCount} waiting)</span>
                </h2>

                <div>
                  <h3 className="text-base font-semibold mb-3 text-foreground">Pending User Registrations</h3>
                  {pendingUsers.length === 0 ? (
                    <div className="bg-card rounded-2xl border border-border p-6 text-center">
                      <CheckCircle className="w-10 h-10 text-success mx-auto mb-3" />
                      <p className="text-muted-foreground">No pending user registrations.</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {pendingUsers.map((u) => (
                        <motion.div key={`user-${u.id}`} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                          <div className="flex items-center justify-between gap-4">
                            <div>
                              <h3 className="font-bold text-card-foreground">{u.name}</h3>
                              <p className="text-sm text-muted-foreground">{u.email}</p>
                              <div className="flex gap-2 mt-1">
                                <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize">{u.role}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[u.status] || ""}`}>{u.status}</span>
                              </div>
                              <p className="text-xs text-muted-foreground mt-1">{u.created_at ? new Date(u.created_at).toLocaleDateString() : "No date"}</p>
                            </div>
                            <div className="flex gap-2">
                              <Button size="sm" variant="ghost" onClick={() => setModal({ type: "user", data: u })} className="gap-1"><Info className="w-4 h-4" /> Info</Button>
                              <Button size="sm" variant="hero" onClick={() => approveUser(u.id)}>Approve</Button>
                              <Button size="sm" variant="destructive" onClick={() => rejectUser(u.id)}>Reject</Button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-semibold mb-3 text-foreground">Pending Care Requests</h3>
                  {pendingCareRequests.length === 0 ? (
                    <div className="bg-card rounded-2xl border border-border p-6 text-center"><CheckCircle className="w-10 h-10 text-success mx-auto mb-3" /><p className="text-muted-foreground">No pending care requests.</p></div>
                  ) : (
                    <div className="space-y-3">
                      {pendingCareRequests.map((r) => (
                        <motion.div key={`care-pending-${r.id}`} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <h3 className="font-bold text-card-foreground">{r.help_type}</h3>
                                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${statusColors[r.status] || ""}`}>{r.status}</span>
                                <MLPriorityBadge priority={r.priority} confidence={r.ml_confidence} />
                                <SpamBadge isSpam={r.is_spam} predictedCategory={r.spam_predicted_category} reason={r.spam_reason} />
                              </div>
                              <p className="text-sm text-muted-foreground">{r.description}</p>
                              <p className="text-xs text-muted-foreground mt-1">{r.location}{r.age ? ` · Age ${r.age}` : ""}{r.elder_name ? ` · ${r.elder_name}` : ""}</p>
                            </div>
                            <div className="flex gap-2 flex-shrink-0">
                              <Button size="sm" variant="ghost" onClick={() => setModal({ type: "care", data: r })}><Info className="w-4 h-4" /></Button>
                              <Button size="sm" variant="hero" onClick={() => handleApproveCareRequest(r.id)}>Approve</Button>
                              <Button size="sm" variant="destructive" onClick={() => handleRejectCareRequest(r.id)}>Reject</Button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-semibold mb-3 text-foreground">Pending Orphan Requests</h3>
                  {pendingOrphanRequests.length === 0 ? (
                    <div className="bg-card rounded-2xl border border-border p-6 text-center"><CheckCircle className="w-10 h-10 text-success mx-auto mb-3" /><p className="text-muted-foreground">No pending orphan requests.</p></div>
                  ) : (
                    <div className="space-y-3">
                      {pendingOrphanRequests.map((r) => (
                        <motion.div key={`orphan-pending-${r.id}`} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-bold text-card-foreground">{r.child_name}</h3>
                                <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${statusColors[r.status] || ""}`}>{r.status}</span>
                              </div>
                              <p className="text-sm text-muted-foreground">{r.description}</p>
                              <p className="text-xs text-muted-foreground mt-1">Age {r.age}{r.guardian ? ` · Guardian: ${r.guardian}` : ""}</p>
                              <div className="flex flex-wrap gap-1 mt-2">
                                {safeSupportTypes(r.support_types).map((t: string) => (<span key={t} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{t}</span>))}
                              </div>
                            </div>
                            <div className="flex gap-2 flex-shrink-0">
                              <Button size="sm" variant="ghost" onClick={() => setModal({ type: "orphan", data: r })}><Info className="w-4 h-4" /></Button>
                              <Button size="sm" variant="hero" onClick={() => handleApproveOrphanRequest(r.id)}>Approve</Button>
                              <Button size="sm" variant="destructive" onClick={() => handleRejectOrphanRequest(r.id)}>Reject</Button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* ── CARE REQUESTS ── */}
            {!loading && tab === "care" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-3">
                <h2 className="text-lg font-bold font-display mb-4 text-foreground">Care Requests</h2>
                {careRequests.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center"><FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" /><p className="text-muted-foreground">No care requests yet.</p></div>
                ) : careRequests.map((r) => (
                  <motion.div key={r.id} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <h3 className="font-bold text-card-foreground">{r.help_type}</h3>
                          <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${statusColors[r.status] || ""}`}>{r.status}</span>
                          <MLPriorityBadge priority={r.priority} confidence={r.ml_confidence} />
                          <SpamBadge isSpam={r.is_spam} predictedCategory={r.spam_predicted_category} reason={r.spam_reason} />
                        </div>
                        <p className="text-sm text-muted-foreground">{r.description}</p>
                        <p className="text-xs text-muted-foreground mt-1">{r.location}{r.age ? ` · Age ${r.age}` : ""}{r.elder_name ? ` · ${r.elder_name}` : ""}</p>
                      </div>
                      <div className="flex gap-2 flex-shrink-0">
                        <Button size="sm" variant="ghost" onClick={() => setModal({ type: "care", data: r })}><Info className="w-4 h-4" /></Button>
                        {r.status === "pending" && (<><Button size="sm" variant="hero" onClick={() => handleApproveCareRequest(r.id)}>Approve</Button><Button size="sm" variant="destructive" onClick={() => handleRejectCareRequest(r.id)}>Reject</Button></>)}
                        {r.status === "approved" && <Button size="sm" variant="destructive" onClick={() => handleRejectCareRequest(r.id)}>Reject</Button>}
                        {r.status === "rejected" && <Button size="sm" variant="hero" onClick={() => handleApproveCareRequest(r.id)}>Re-approve</Button>}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}

            {/* ── ORPHAN REQUESTS ── */}
            {!loading && tab === "orphan" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-3">
                <h2 className="text-lg font-bold font-display mb-4 text-foreground">Orphan Support Requests</h2>
                {orphanRequests.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center"><FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" /><p className="text-muted-foreground">No orphan requests yet.</p></div>
                ) : orphanRequests.map((r) => {
                  const supportTypes = safeSupportTypes(r.support_types);
                  const assignedNgoName = r.assigned_ngo_id ? ngos.find((n: any) => String(n.id) === String(r.assigned_ngo_id))?.organization || `NGO #${r.assigned_ngo_id}` : null;
                  return (
                    <motion.div key={r.id} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <h3 className="font-bold text-card-foreground">{r.child_name}, age {r.age}</h3>
                            <span className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${statusColors[r.status] || ""}`}>{r.status}</span>
                          </div>
                          <div className="flex flex-wrap gap-1 mt-1">{supportTypes.map((t: string) => (<span key={t} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{t}</span>))}</div>
                          <p className="text-sm text-muted-foreground mt-2">{r.description}</p>
                          {r.guardian && <p className="text-xs text-muted-foreground mt-1">Guardian: {r.guardian}</p>}
                          {assignedNgoName && <p className="text-xs text-primary font-medium mt-1">Assigned NGO: {assignedNgoName}</p>}
                        </div>
                        <div className="flex gap-2 flex-shrink-0 flex-col items-end">
                          <Button size="sm" variant="ghost" onClick={() => setModal({ type: "orphan", data: r })}><Info className="w-4 h-4" /></Button>
                          {r.status === "pending" && (<><Button size="sm" variant="hero" onClick={() => handleApproveOrphanRequest(r.id)}>Approve</Button><Button size="sm" variant="destructive" onClick={() => handleRejectOrphanRequest(r.id)}>Reject</Button></>)}
                          {(r.status === "approved" || r.status === "assigned") && <Button size="sm" variant="hero" onClick={() => { setAssignModal(r); setSelectedNgo(""); }} className="gap-1"><Building2 className="w-3.5 h-3.5" />{r.status === "assigned" ? "Reassign NGO" : "Assign NGO"}</Button>}
                          {r.status === "approved" && <Button size="sm" variant="destructive" onClick={() => handleRejectOrphanRequest(r.id)}>Reject</Button>}
                          {r.status === "rejected" && <Button size="sm" variant="hero" onClick={() => handleApproveOrphanRequest(r.id)}>Re-approve</Button>}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}

            {/* ── PRIORITY ── */}
            {!loading && tab === "priority" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
                <h2 className="text-lg font-bold font-display mb-4 text-foreground">Priority</h2>
                {approvedCareRequests.length === 0 && approvedOrphanRequests.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center"><CheckCircle className="w-12 h-12 text-success mx-auto mb-4" /><p className="text-muted-foreground">No approved requests yet.</p></div>
                ) : (
                  <div className="space-y-3">
                    {approvedCareRequests.map((r) => (
                      <motion.div key={`priority-care-${r.id}`} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap mb-1">
                              <h3 className="font-bold text-card-foreground">{r.help_type}</h3>
                              <MLPriorityBadge priority={r.priority} confidence={r.ml_confidence} />
                              <SpamBadge isSpam={r.is_spam} predictedCategory={r.spam_predicted_category} reason={r.spam_reason} />
                            </div>
                            <p className="text-sm text-muted-foreground">{r.description}</p>
                            <p className="text-xs text-muted-foreground mt-1">{r.location}{r.age ? ` · Age ${r.age}` : ""}{r.elder_name ? ` · ${r.elder_name}` : ""}</p>
                            {r.assigned_ngo_id && <p className="text-xs text-primary font-medium mt-1">Linked NGO: {ngos.find((n: any) => String(n.id) === String(r.assigned_ngo_id))?.organization || `NGO #${r.assigned_ngo_id}`}</p>}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap justify-end">
                            <Button size="sm" variant="ghost" onClick={() => setModal({ type: "care", data: r })} className="gap-1"><Info className="w-4 h-4" /> Info</Button>
                            <Button size="sm" variant="outline" onClick={() => { setAssignModal({ ...r, requestType: "care" }); setSelectedNgo(""); }}>Link NGO</Button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                    {approvedOrphanRequests.map((r) => (
                      <motion.div key={`priority-orphan-${r.id}`} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <h3 className="font-bold text-card-foreground">Orphan Request — {r.child_name}</h3>
                            <p className="text-sm text-muted-foreground mt-1">{r.description}</p>
                            <p className="text-xs text-muted-foreground mt-1">Age {r.age}</p>
                            <div className="flex flex-wrap gap-1 mt-2">{safeSupportTypes(r.support_types).map((t: string) => (<span key={t} className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{t}</span>))}</div>
                            <div className="mt-2"><MLPriorityBadge priority={r.priority} confidence={r.ml_confidence} /></div>
                          </div>
                          <div className="flex items-center gap-3">
                            <Button size="sm" variant="ghost" onClick={() => setModal({ type: "orphan", data: r })} className="gap-1"><Info className="w-4 h-4" /> Info</Button>
                            <Button size="sm" variant="outline" onClick={() => { setAssignModal({ ...r, requestType: "orphan" }); setSelectedNgo(""); }}>Link NGO</Button>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── WELL-BEING ── */}
            {!loading && tab === "wellbeing" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-bold font-display text-foreground">Well-being Health Tracker</h2>
                  <Button size="sm" variant="hero" onClick={() => setWbModal(true)} className="gap-1">
                    <Plus className="w-4 h-4" /> Add Record
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">Track the health status of elders, caretakers, and orphans in the system.</p>
                {wellBeingLogs.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center">
                    <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No well-being records yet. Add one to start tracking.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {wellBeingLogs.map((log) => (
                      <motion.div key={log.id} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <h3 className="font-bold text-card-foreground">{log.user_name}</h3>
                            <p className="text-sm text-muted-foreground">{log.user_email}</p>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize">{log.user_role}</span>
                            {log.notes && <p className="text-sm text-muted-foreground mt-2">{log.notes}</p>}
                            <p className="text-xs text-muted-foreground mt-2">{new Date(log.recorded_at).toLocaleString()}</p>
                          </div>
                          <span className={`text-xs px-3 py-1 rounded-full font-semibold capitalize ${healthColors[log.health_status] || "bg-muted text-muted-foreground"}`}>
                            {log.health_status}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── SECURITY ── */}
            {!loading && tab === "security" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
                <h2 className="text-lg font-bold font-display text-foreground">Security Log</h2>
                <p className="text-sm text-muted-foreground">Tracks suspicious activities, failed logins, and flagged accounts.</p>
                {securityLogs.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center">
                    <Shield className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No security events recorded.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {securityLogs.map((log) => (
                      <motion.div key={log.id} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <p className="font-semibold text-card-foreground">{log.email || "Unknown"}</p>
                            {log.ip_address && <p className="text-xs text-muted-foreground">IP: {log.ip_address}</p>}
                            {log.details && <p className="text-sm text-muted-foreground mt-1">{log.details}</p>}
                            <p className="text-xs text-muted-foreground mt-2">{new Date(log.created_at).toLocaleString()}</p>
                          </div>
                          <span className={`text-xs px-3 py-1 rounded-full font-semibold capitalize whitespace-nowrap ${securityColors[log.event_type] || "bg-muted text-muted-foreground"}`}>
                            {log.event_type.replace("_", " ")}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── CONSENTS ── */}
            {!loading && tab === "consents" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
                <h2 className="text-lg font-bold font-display text-foreground">Consent Records</h2>
                <p className="text-sm text-muted-foreground">Users who have agreed to caretaker help or NGO transfer.</p>
                {consents.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center">
                    <ClipboardList className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No consent records yet.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {consents.map((c) => (
                      <motion.div key={c.id} variants={item} className="bg-card rounded-2xl border border-border p-5 shadow-card">
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <h3 className="font-bold text-card-foreground">{c.user_name}</h3>
                            <p className="text-sm text-muted-foreground">{c.user_email}</p>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground capitalize">{c.user_role}</span>
                            <p className="text-sm text-foreground mt-2 italic">"{c.consent_text}"</p>
                            <p className="text-xs text-muted-foreground mt-2">{new Date(c.accepted_at).toLocaleString()}</p>
                          </div>
                          <span className={`text-xs px-3 py-1 rounded-full font-semibold ${c.accepted ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                            {c.accepted ? "Accepted" : "Declined"}
                          </span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}

            {/* ── AUDIT LOG ── */}
            {!loading && tab === "auditlog" && (
              <motion.div variants={container} initial="hidden" animate="show" className="space-y-4">
                <h2 className="text-lg font-bold font-display text-foreground">Audit Log</h2>
                <p className="text-sm text-muted-foreground">A complete record of every admin and user action in the system.</p>
                {auditLogs.length === 0 ? (
                  <div className="bg-card rounded-2xl border border-border p-12 text-center">
                    <ScrollText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground">No audit records yet.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {auditLogs.map((log) => (
                      <motion.div key={log.id} variants={item} className="bg-card rounded-xl border border-border p-4 shadow-card">
                        <div className="flex justify-between items-start gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-mono bg-primary/10 text-primary px-2 py-0.5 rounded">{log.action}</span>
                              {log.user_name && <span className="text-sm font-medium text-card-foreground">{log.user_name}</span>}
                              {log.user_email && <span className="text-xs text-muted-foreground">({log.user_email})</span>}
                            </div>
                            <p className="text-sm text-muted-foreground mt-1">{log.description}</p>
                          </div>
                          <p className="text-xs text-muted-foreground whitespace-nowrap">{new Date(log.created_at).toLocaleString()}</p>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        </div>

        {/* ── DETAIL MODAL ── */}
        {modal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-xl p-6 w-full max-w-md border shadow-lg max-h-[80vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold">Details</h2>
                <button onClick={() => setModal(null)}><X className="w-5 h-5" /></button>
              </div>
              {modal.type === "user" && (
                <div className="space-y-2 text-sm">
                  <p><b>Name:</b> {modal.data.name}</p>
                  <p><b>Email:</b> {modal.data.email}</p>
                  <p><b>Role:</b> <span className="capitalize">{modal.data.role}</span></p>
                  <p><b>Status:</b> <span className="capitalize">{modal.data.status}</span></p>
                  <p><b>Registered:</b> {modal.data.created_at ? new Date(modal.data.created_at).toLocaleString() : "N/A"}</p>
                </div>
              )}
              {modal.type === "care" && (
                <div className="space-y-2 text-sm">
                  <p><b>Help Type:</b> {modal.data.help_type}</p>
                  <p><b>Age:</b> {modal.data.age}</p>
                  <p><b>Location:</b> {modal.data.location}</p>
                  {modal.data.elder_name && <p><b>Submitted by:</b> {modal.data.elder_name}</p>}
                  <p><b>Description:</b> {modal.data.description}</p>
                  <div className="flex items-center gap-2">
                    <b>ML Priority:</b>
                    <MLPriorityBadge priority={modal.data.priority} confidence={modal.data.ml_confidence} />
                  </div>
                  {modal.data.ml_confidence && (
                    <p className="text-xs text-muted-foreground">Confidence: {(modal.data.ml_confidence * 100).toFixed(1)}%</p>
                  )}
                  <p><b>Status:</b> <span className="capitalize">{modal.data.status}</span></p>
                  <p><b>Created:</b> {modal.data.created_at ? new Date(modal.data.created_at).toLocaleString() : "N/A"}</p>
                  <div className="pt-2">
                    <Button size="sm" variant="outline" className="gap-1 w-full" onClick={() => { handleRepredictPriority(modal.data.id); setModal(null); }}>
                      🤖 Re-run ML Priority
                    </Button>
                  </div>
                </div>
              )}
              {modal.type === "orphan" && (
                <div className="space-y-2 text-sm">
                  <p><b>Child Name:</b> {modal.data.child_name}</p>
                  <p><b>Age:</b> {modal.data.age}</p>
                  {modal.data.guardian && <p><b>Guardian:</b> {modal.data.guardian}</p>}
                  <p><b>Support Types:</b> {safeSupportTypes(modal.data.support_types).join(", ")}</p>
                  <p><b>Description:</b> {modal.data.description}</p>
                  <div className="flex items-center gap-2">
                    <b>Priority:</b>
                    <MLPriorityBadge priority={modal.data.priority} confidence={modal.data.ml_confidence} />
                  </div>
                  <p><b>Status:</b> <span className="capitalize">{modal.data.status}</span></p>
                  <p><b>Created:</b> {modal.data.created_at ? new Date(modal.data.created_at).toLocaleString() : "N/A"}</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── ASSIGN NGO MODAL ── */}
        {assignModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-2xl p-6 w-full max-w-md border shadow-lg">
              <div className="flex justify-between items-center mb-1">
                <h2 className="text-lg font-bold font-display text-foreground">Assign NGO</h2>
                <button onClick={() => setAssignModal(null)}><X className="w-5 h-5 text-muted-foreground" /></button>
              </div>
              <p className="text-sm text-muted-foreground mb-4">For: <span className="font-medium text-foreground">{assignModal.child_name || assignModal.help_type || "Request"}</span></p>
              {ngos.length === 0 ? (
                <div className="bg-warning/10 border border-warning/20 rounded-xl p-4 text-sm text-warning mb-4">No approved NGOs found. Approve an NGO first from the Users tab.</div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto mb-4">
                  {ngos.map((ngo: any) => (
                    <label key={ngo.id} className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${selectedNgo === String(ngo.id) ? "border-primary bg-primary/5" : "border-border hover:border-primary/30"}`}>
                      <input type="radio" name="assign-ngo" value={ngo.id} checked={selectedNgo === String(ngo.id)} onChange={(e) => setSelectedNgo(e.target.value)} className="mt-1" />
                      <div>
                        <div className="font-semibold text-sm text-card-foreground">{ngo.organization || ngo.name}</div>
                        <div className="text-xs text-muted-foreground">{ngo.email}</div>
                        {ngo.focus_area && <span className="text-xs bg-secondary text-secondary-foreground px-2 py-0.5 rounded-full mt-1 inline-block">{ngo.focus_area}</span>}
                      </div>
                    </label>
                  ))}
                </div>
              )}
              <div className="flex gap-3 justify-end">
                <Button variant="outline" onClick={() => setAssignModal(null)}>Cancel</Button>
                <Button variant="hero" onClick={assignNgo} disabled={!selectedNgo || assigning || ngos.length === 0}>{assigning ? "Assigning…" : "Confirm Assignment"}</Button>
              </div>
            </div>
          </div>
        )}

        {/* ── WELL-BEING MODAL ── */}
        {wbModal && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-card rounded-2xl p-6 w-full max-w-md border shadow-lg">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-bold font-display text-foreground">Add Well-being Record</h2>
                <button onClick={() => setWbModal(false)}><X className="w-5 h-5 text-muted-foreground" /></button>
              </div>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-foreground block mb-1">User</label>
                  <select
                    className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground"
                    value={wbForm.userId}
                    onChange={(e) => setWbForm({ ...wbForm, userId: e.target.value })}
                  >
                    <option value="">Select a user…</option>
                    {wellBeingUsers.map((u: any) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.email}) — {u.role}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground block mb-1">Health Status</label>
                  <select
                    className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground"
                    value={wbForm.healthStatus}
                    onChange={(e) => setWbForm({ ...wbForm, healthStatus: e.target.value })}
                  >
                    <option value="good">Good</option>
                    <option value="fair">Fair</option>
                    <option value="poor">Poor</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground block mb-1">Notes (optional)</label>
                  <textarea
                    className="w-full border border-border rounded-xl px-3 py-2 text-sm bg-background text-foreground resize-none"
                    rows={3}
                    placeholder="Any additional observations…"
                    value={wbForm.notes}
                    onChange={(e) => setWbForm({ ...wbForm, notes: e.target.value })}
                  />
                </div>
                <div className="flex gap-3 justify-end">
                  <Button variant="outline" onClick={() => setWbModal(false)}>Cancel</Button>
                  <Button variant="hero" onClick={submitWellBeing}>Save Record</Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
