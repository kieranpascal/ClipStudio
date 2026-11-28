import { Mail, Plus, Send, Trash2, UserX } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { EmailSettingsConfig } from "../../../shared/types";
import {
  useAddEmailStepMutation,
  useCreateEmailSequenceMutation,
  useDeleteEmailStepMutation,
  useEmailSequencesQuery,
  useSandboxInboxQuery,
  useSendTestDripMutation,
  useSubscribersQuery,
  useUnsubscribeSubscriberMutation,
} from "../../api/funnels";
import { DataExportButton } from "../../components/chrome/DataExportButton";
import { StudioSectionHeader } from "../../components/chrome/StudioChrome";
import { useUiStore } from "../../stores/uiStore";
import { EmailSandboxPanel } from "./EmailSandboxPanel";
import { OfferLadderPanel } from "./OfferLadderPanel";

export function EmailSequencesSubView() {
  const { pushToast } = useUiStore();
  const seqQuery = useEmailSequencesQuery();
  const inboxQuery = useSandboxInboxQuery();
  const subsQuery = useSubscribersQuery();
  const createSeqMut = useCreateEmailSequenceMutation();
  const addStepMut = useAddEmailStepMutation();
  const delStepMut = useDeleteEmailStepMutation();
  const testDripMut = useSendTestDripMutation();
  const unsubMut = useUnsubscribeSubscriberMutation();

  const sequences = seqQuery.data?.sequences || [];
  const settings: EmailSettingsConfig = inboxQuery.data?.settings ||
    seqQuery.data?.emailSettings || {
      liveEmailSendingEnabled: false,
      provider: "sandbox",
      fromName: "ClipStudio Creator Desk",
      fromEmail: "studio@clipstudio.local",
      replyTo: null,
      smtpHost: "",
      smtpPort: 587,
      smtpSecure: false,
      smtpUser: "",
    };
  const deliveries = inboxQuery.data?.deliveries || [];
  const subscribers = subsQuery.data?.subscribers || [];

  const [seqName, setSeqName] = useState("");
  const [selectedSeqId, setSelectedSeqId] = useState("");
  const [delayDays, setDelayDays] = useState(0);
  const [subjectA, setSubjectA] = useState("");
  const [subjectB, setSubjectB] = useState("");
  const [bodyMarkdown, setBodyMarkdown] = useState(
    "Here is your requested creator workflow.\n\n- Step 1: Audit your 0-3s hook\n- Step 2: Route bio clicks through /go"
  );
  const [selectedDeliveryId, setSelectedDeliveryId] = useState("");

  const activeSeq = sequences.find((s) => s.id === selectedSeqId) || sequences[0] || null;

  const handleCreateSeq = async (e: FormEvent) => {
    e.preventDefault();
    const res = await createSeqMut.mutateAsync({ name: seqName });
    setSelectedSeqId(res.sequence.id);
    setSeqName("");
    pushToast({ title: "Email sequence created", detail: res.sequence.name, tone: "emerald" });
  };

  const handleAddStep = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeSeq) return;
    await addStepMut.mutateAsync({
      sequenceId: activeSeq.id,
      step: {
        delayDays,
        subjectA,
        subjectB: subjectB.trim() || null,
        bodyMarkdown,
      },
    });
    setSubjectA("");
    setSubjectB("");
    pushToast({ title: "Drip step added", detail: `Day ${delayDays}`, tone: "emerald" });
  };

  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <section className="xl:col-span-6 p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-4">
          <StudioSectionHeader
            zone="action"
            title="Multi-Step Drip Sequences (Subject A/B)"
            detail={`${sequences.length} sequences`}
            rightSlot={<Mail className="w-4 h-4 text-[#E1392B]" />}
          />

          <form onSubmit={handleCreateSeq} className="flex gap-2 text-xs">
            <input
              required
              value={seqName}
              onChange={(e) => setSeqName(e.target.value)}
              placeholder="New sequence name (e.g., AI Shorts Welcome)"
              className="flex-1 h-8 px-2.5 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117]"
            />
            <button
              type="submit"
              className="h-8 px-3 rounded-xs bg-[#E1392B] text-white font-semibold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create</span>
            </button>
          </form>

          <div className="flex flex-wrap gap-1.5">
            {sequences.map((seq) => (
              <button
                key={seq.id}
                type="button"
                onClick={() => setSelectedSeqId(seq.id)}
                className={`h-7 px-2.5 rounded-xs border text-xs font-semibold ${
                  activeSeq?.id === seq.id
                    ? "border-[#E1392B] bg-[#E1392B]/10 text-[#E1392B]"
                    : "border-[#CDD5E0] dark:border-[#252C3B]"
                }`}
              >
                {seq.name} ({seq.steps.length})
              </button>
            ))}
          </div>

          {activeSeq && (
            <>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {activeSeq.steps.map((step) => (
                  <div
                    key={step.id}
                    className="p-2.5 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] flex items-start justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] text-[#10B981]">
                        STEP {step.stepOrder} · DAY {step.delayDays} ({step.delayHours}h)
                      </div>
                      <div className="font-semibold">A: {step.subjectA}</div>
                      {step.subjectB && (
                        <div className="text-[11px] text-slate-400">B: {step.subjectB}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          const dlv = await testDripMut.mutateAsync({
                            sequenceId: activeSeq.id,
                            stepId: step.id,
                            recipientEmail: "preview@clipstudio.local",
                          });
                          setSelectedDeliveryId(dlv.delivery.id);
                          pushToast({
                            title: "Rendered into Sandbox Inbox",
                            detail: dlv.delivery.subject || step.subjectA,
                            tone: "emerald",
                          });
                        }}
                        className="h-7 px-2 rounded-xs border border-[#10B981]/50 text-[#10B981] text-[11px] inline-flex items-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Render</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void delStepMut.mutateAsync(step.id)}
                        className="h-7 w-7 text-slate-400 hover:text-[#E1392B] inline-flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleAddStep}
                className="p-3 rounded-xs border border-[#DCE2EC] dark:border-[#252C3B] bg-[#F8FAFC] dark:bg-[#0E1117] space-y-2 text-xs"
              >
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={delayDays}
                    onChange={(e) => setDelayDays(Number(e.target.value))}
                    placeholder="Delay Days"
                    className="h-7 px-2 font-mono rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  />
                  <input
                    required
                    value={subjectA}
                    onChange={(e) => setSubjectA(e.target.value)}
                    placeholder="Subject A"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  />
                  <input
                    value={subjectB}
                    onChange={(e) => setSubjectB(e.target.value)}
                    placeholder="Subject B (A/B split)"
                    className="h-7 px-2 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                  />
                </div>
                <textarea
                  rows={3}
                  required
                  value={bodyMarkdown}
                  onChange={(e) => setBodyMarkdown(e.target.value)}
                  className="w-full p-2 font-mono text-[11px] rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922]"
                />
                <button
                  type="submit"
                  className="h-7 px-3 rounded-xs bg-[#0F172A] dark:bg-[#F8FAFC] text-white dark:text-[#0B0E14] font-semibold"
                >
                  Add Sequence Step
                </button>
              </form>
            </>
          )}
        </section>

        <div className="xl:col-span-6 space-y-4">
          <EmailSandboxPanel
            settings={settings}
            deliveries={deliveries}
            selectedDeliveryId={selectedDeliveryId}
            onSelectDelivery={setSelectedDeliveryId}
          />
        </div>
      </div>

      <OfferLadderPanel sequences={sequences} />

      <section className="p-4 rounded-xs border border-[#CDD5E0] dark:border-[#252C3B] bg-white dark:bg-[#151922] space-y-3">
        <StudioSectionHeader
          zone="telemetry"
          title="Owned Subscribers"
          detail={`${subscribers.length} contacts`}
          rightSlot={<DataExportButton entity="subscribers" label="Subscribers" />}
        />
        <div className="overflow-x-auto max-h-48">
          <table className="w-full text-left text-xs font-mono">
            <thead className="text-[10px] text-slate-500 border-b border-[#DCE2EC] dark:border-[#252C3B]">
              <tr>
                <th className="py-1.5 pr-3">EMAIL</th>
                <th className="py-1.5 pr-3">TAGS</th>
                <th className="py-1.5 pr-3">STATUS</th>
                <th className="py-1.5 text-right">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF1F6] dark:divide-[#1E2433]">
              {subscribers.map((sub) => (
                <tr key={sub.id}>
                  <td className="py-1.5 pr-3">{sub.email}</td>
                  <td className="py-1.5 pr-3 text-slate-400">
                    {(sub.tags || []).join(", ") || "—"}
                  </td>
                  <td
                    className={`py-1.5 pr-3 ${
                      sub.status === "active" ? "text-[#10B981]" : "text-[#E1392B]"
                    }`}
                  >
                    {sub.status}
                  </td>
                  <td className="py-1.5 text-right">
                    {sub.status === "active" && (
                      <button
                        type="button"
                        onClick={() => void unsubMut.mutateAsync(sub.id)}
                        className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#E1392B]"
                      >
                        <UserX className="w-3 h-3" />
                        <span>Unsubscribe</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
