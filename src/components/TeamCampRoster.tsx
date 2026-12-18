"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  ChevronDown,
  ChevronUp,
  Search,
  Users,
  Check,
  LayoutGrid,
  List,
} from "lucide-react";

interface TeamCampRosterProps {
  canAssign?: boolean;
}

type CampPhaseKey = "precamp_roles" | "during_camp_roles" | "post_camp_roles";

const PHASE_CONFIG: {
  key: CampPhaseKey;
  label: string;
  shortLabel: string;
  badgeStyle: string;
  activeBtnStyle: string;
}[] = [
  {
    key: "precamp_roles",
    label: "Pre-Camp Role(s)",
    shortLabel: "Pre-Camp",
    badgeStyle: "bg-blue-50 text-blue-700 border-blue-200",
    activeBtnStyle: "bg-blue-600 text-white border-blue-600",
  },
  {
    key: "during_camp_roles",
    label: "During Camp Role(s)",
    shortLabel: "During Camp",
    badgeStyle: "bg-orange-50 text-orange-700 border-orange-200",
    activeBtnStyle: "bg-orange-500 text-white border-orange-500",
  },
  {
    key: "post_camp_roles",
    label: "Post-Camp Role(s)",
    shortLabel: "Post-Camp",
    badgeStyle: "bg-emerald-50 text-emerald-700 border-emerald-200",
    activeBtnStyle: "bg-emerald-600 text-white border-emerald-600",
  },
];

const DEPARTMENTS = [
  "Accommodation",
  "Decorations",
  "Media",
  "Protocol and Ushering",
  "Registration",
  "Sanitation",
  "Sports and Games",
  "Welfare",
  "Worship",
  "Prayer",
  "Medical",
];

export default function TeamCampRoster({ canAssign = false }: TeamCampRosterProps) {
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [formsMap, setFormsMap] = useState<Record<string, any>>({});
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<"members" | "departments">("members");
  const [loading, setLoading] = useState(true);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    async function loadRoster() {
      setLoading(true);

      const { data: formsData } = await supabase
        .from("admin_custom_forms")
        .select("*")
        .order("created_at", { ascending: false });

      const fMap: Record<string, any> = {};
      (formsData || []).forEach((f) => {
        fMap[f.id] = f;
      });
      setFormsMap(fMap);

      const { data: subData, error } = await supabase
        .from("admin_form_submissions")
        .select("*")
        .order("submitted_at", { ascending: false });

      if (!error && subData) {
        const teamSubs = subData.filter((sub) => {
          const form = fMap[sub.form_id];
          if (!form) return true;
          return /team\s*preparation|departmental\s*placement/i.test(form.title || "");
        });
        setSubmissions(teamSubs);
      }

      setLoading(false);
    }

    loadRoster();
  }, []);

  function getQuestionAnswerPairs(sub: any): { question: string; answer: string }[] {
    const form = formsMap[sub.form_id];
    const questions = Array.isArray(form?.questions) ? form.questions : [];
    const answers = sub.answers || {};

    if (questions.length > 0) {
      return questions.map((q: any, qIdx: number) => {
        const qText = typeof q === "string" ? q : q?.text || `Question ${qIdx + 1}`;
        const rawAnswer = answers[qIdx] ?? answers[String(qIdx)];

        let displayAnswer = "No response";
        if (Array.isArray(rawAnswer)) {
          displayAnswer = rawAnswer.length > 0 ? rawAnswer.join(", ") : "None selected";
        } else if (
          rawAnswer !== undefined &&
          rawAnswer !== null &&
          String(rawAnswer).trim() !== ""
        ) {
          displayAnswer = String(rawAnswer);
        }

        return { question: qText, answer: displayAnswer };
      });
    }

    return Object.entries(answers).map(([idx, rawAnswer], i) => {
      const displayAnswer = Array.isArray(rawAnswer)
        ? rawAnswer.join(", ")
        : String(rawAnswer ?? "No response");
      return { question: `Question ${Number(idx) + 1 || i + 1}`, answer: displayAnswer };
    });
  }

  function getMemberName(sub: any): string {
    const pairs = getQuestionAnswerPairs(sub);
    const namePair = pairs.find((p) => /full\s*name|your\s*name|name/i.test(p.question));
    if (namePair && namePair.answer !== "No response") {
      return namePair.answer;
    }
    if (sub.member_name && !sub.member_name.includes("@")) {
      return sub.member_name;
    }
    if (pairs[0] && pairs[0].answer !== "No response") {
      return pairs[0].answer;
    }
    return sub.member_email || "Team Member";
  }

  function getDropdownPairs(sub: any): { question: string; answer: string }[] {
    const pairs = getQuestionAnswerPairs(sub);
    const memberName = getMemberName(sub);
    return pairs.filter(
      (p) =>
        p.answer !== memberName &&
        !/^full\s*name$|^your\s*name$|^name$/i.test(p.question.trim())
    );
  }

  async function handleToggleRole(sub: any, phaseKey: CampPhaseKey, roleName: string) {
    const currentRoles: string[] = Array.isArray(sub[phaseKey]) ? sub[phaseKey] : [];
    const exists = currentRoles.includes(roleName);
    const updatedRoles = exists
      ? currentRoles.filter((r) => r !== roleName)
      : [...currentRoles, roleName];

    const lockId = `${sub.id}-${phaseKey}`;
    setSavingKey(lockId);

    const { error } = await supabase
      .from("admin_form_submissions")
      .update({ [phaseKey]: updatedRoles })
      .eq("id", sub.id);

    setSavingKey(null);

    if (!error) {
      setSubmissions((prev) =>
        prev.map((item) =>
          item.id === sub.id ? { ...item, [phaseKey]: updatedRoles } : item
        )
      );
    } else {
      alert("Could not update role: " + error.message);
    }
  }

  const filteredMembers = submissions.filter((sub) =>
    getMemberName(sub).toLowerCase().includes(search.toLowerCase())
  );

  // Build live department grouping across Pre-Camp, During Camp, and Post-Camp
  const departmentSummary = DEPARTMENTS.map((dept) => {
    const byPhase: Record<CampPhaseKey, string[]> = {
      precamp_roles: [],
      during_camp_roles: [],
      post_camp_roles: [],
    };

    const uniqueMembers = new Set<string>();

    submissions.forEach((sub) => {
      const name = getMemberName(sub);
      PHASE_CONFIG.forEach((phase) => {
        const assigned: string[] = Array.isArray(sub[phase.key]) ? sub[phase.key] : [];
        if (assigned.includes(dept)) {
          byPhase[phase.key].push(name);
          uniqueMembers.add(name);
        }
      });
    });

    return {
      department: dept,
      totalUnique: uniqueMembers.size,
      byPhase,
    };
  }).filter((item) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      item.department.toLowerCase().includes(q) ||
      Object.values(item.byPhase).some((names) =>
        names.some((n) => n.toLowerCase().includes(q))
      )
    );
  });

  if (loading) {
    return <p className="py-4 text-xs text-gray-500">Loading registered team members...</p>;
  }

  return (
    <div className="space-y-4">
      {/* Top Toolbar: View Switcher + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-gray-200 bg-gray-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode("members")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === "members"
                  ? "bg-white text-gray-900 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <List size={14} />
              <span>By Member ({submissions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("departments")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                viewMode === "departments"
                  ? "bg-white text-gray-900 shadow-xs"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <LayoutGrid size={14} />
              <span>By Department ({DEPARTMENTS.length})</span>
            </button>
          </div>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              viewMode === "members"
                ? "Search registered name..."
                : "Search department or person..."
            }
            className="w-full rounded-xl border border-gray-300 bg-white py-2 pl-9 pr-3 text-xs text-gray-900 focus:border-orange-500 focus:outline-none"
          />
        </div>
      </div>

      {/* VIEW 1: BY TEAM MEMBER (with role assignment toggles) */}
      {viewMode === "members" ? (
        <div className="divide-y divide-gray-100 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          {filteredMembers.length === 0 ? (
            <div className="p-6 text-center text-xs text-gray-500">
              No registered team members yet.
            </div>
          ) : (
            filteredMembers.map((sub) => {
              const isOpen = expandedId === sub.id;
              const memberName = getMemberName(sub);
              const details = getDropdownPairs(sub);

              const precamp: string[] = Array.isArray(sub.precamp_roles)
                ? sub.precamp_roles
                : [];
              const during: string[] = Array.isArray(sub.during_camp_roles)
                ? sub.during_camp_roles
                : [];
              const post: string[] = Array.isArray(sub.post_camp_roles)
                ? sub.post_camp_roles
                : [];
              const hasAnyRole =
                precamp.length > 0 || during.length > 0 || post.length > 0;

              return (
                <div key={sub.id}>
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : sub.id)}
                    className="flex w-full flex-col gap-2 px-5 py-3.5 text-left transition hover:bg-orange-50/40 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-1.5">
                      <span className="block text-sm font-bold text-gray-900">
                        {memberName}
                      </span>

                      {hasAnyRole ? (
                        <div className="flex flex-wrap gap-1.5">
                          {precamp.map((role) => (
                            <span
                              key={`pre-${role}`}
                              className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700"
                            >
                              Pre-Camp: {role}
                            </span>
                          ))}
                          {during.map((role) => (
                            <span
                              key={`dur-${role}`}
                              className="rounded-full border border-orange-200 bg-orange-50 px-2.5 py-0.5 text-[11px] font-semibold text-orange-700"
                            >
                              During Camp: {role}
                            </span>
                          ))}
                          {post.map((role) => (
                            <span
                              key={`post-${role}`}
                              className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700"
                            >
                              Post-Camp: {role}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="block text-[11px] text-gray-400">
                          Role placement pending
                        </span>
                      )}
                    </div>

                    <span className="inline-flex shrink-0 items-center gap-1 self-end text-xs font-semibold text-gray-500 sm:self-center">
                      {isOpen ? "Hide" : "Details"}
                      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-4 border-t border-gray-100 bg-gray-50 px-5 py-4">
                      {/* Assigned Roles Breakdown */}
                      <div className="space-y-2.5 rounded-xl border border-gray-200 bg-white p-3.5">
                        <p className="text-xs font-bold uppercase tracking-wide text-gray-700">
                          Assigned Camp Roles
                        </p>
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          {PHASE_CONFIG.map((phase) => {
                            const assignedList: string[] = Array.isArray(sub[phase.key])
                              ? sub[phase.key]
                              : [];
                            return (
                              <div
                                key={phase.key}
                                className="rounded-lg border border-gray-100 bg-gray-50/70 p-2.5"
                              >
                                <p className="text-[11px] font-bold text-gray-500">
                                  {phase.label}
                                </p>
                                {assignedList.length > 0 ? (
                                  <div className="mt-1.5 flex flex-wrap gap-1">
                                    {assignedList.map((r) => (
                                      <span
                                        key={r}
                                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${phase.badgeStyle}`}
                                      >
                                        {r}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <p className="mt-1 text-xs text-gray-400">
                                    Not yet assigned
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Multi-Role Selector for Camp Registrars & Super Admins */}
                      {canAssign && (
                        <div className="space-y-3 rounded-xl border border-orange-200 bg-orange-50/50 p-4">
                          <div className="flex items-center justify-between">
                            <p className="text-xs font-bold uppercase text-orange-900">
                              Assign Departments (Click to select one or more per phase)
                            </p>
                            {savingKey?.startsWith(sub.id) && (
                              <span className="text-[11px] font-semibold text-orange-600">
                                Saving...
                              </span>
                            )}
                          </div>

                          <div className="space-y-3">
                            {PHASE_CONFIG.map((phase) => {
                              const selectedRoles: string[] = Array.isArray(sub[phase.key])
                                ? sub[phase.key]
                                : [];
                              const isPhaseSaving = savingKey === `${sub.id}-${phase.key}`;

                              return (
                                <div
                                  key={phase.key}
                                  className="rounded-lg border border-orange-200/70 bg-white p-3"
                                >
                                  <p className="mb-2 text-xs font-bold text-gray-800">
                                    {phase.label}
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {DEPARTMENTS.map((dept) => {
                                      const isSelected = selectedRoles.includes(dept);
                                      return (
                                        <button
                                          key={dept}
                                          type="button"
                                          disabled={isPhaseSaving}
                                          onClick={() =>
                                            handleToggleRole(sub, phase.key, dept)
                                          }
                                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                                            isSelected
                                              ? phase.activeBtnStyle
                                              : "border-gray-200 bg-gray-50 text-gray-700 hover:border-gray-300 hover:bg-gray-100"
                                          }`}
                                        >
                                          {isSelected && <Check size={12} />}
                                          <span>{dept}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Form Questions & Answers */}
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {details.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-gray-200 bg-white p-3"
                          >
                            <p className="text-[11px] font-bold text-gray-500">
                              {item.question}
                            </p>
                            <p className="mt-1 text-xs font-medium text-gray-900">
                              {item.answer}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      ) : (
        /* VIEW 2: BY DEPARTMENT (Live breakdown of Pre-Camp, During Camp, and Post-Camp) */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {departmentSummary.length === 0 ? (
            <div className="col-span-full rounded-2xl border border-gray-200 bg-white p-6 text-center text-xs text-gray-500">
              No departments or assigned members match your search.
            </div>
          ) : (
            departmentSummary.map((dept) => (
              <div
                key={dept.department}
                className="flex flex-col rounded-2xl border border-gray-200 bg-white p-5 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between border-b border-gray-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users size={16} className="text-orange-500" />
                    <h3 className="text-sm font-bold text-gray-900">
                      {dept.department}
                    </h3>
                  </div>
                  <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-[11px] font-semibold text-gray-600">
                    {dept.totalUnique} {dept.totalUnique === 1 ? "person" : "people"}
                  </span>
                </div>

                <div className="space-y-3">
                  {PHASE_CONFIG.map((phase) => {
                    const names = dept.byPhase[phase.key];
                    return (
                      <div key={phase.key} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
                            {phase.shortLabel}
                          </span>
                          <span className="text-[11px] font-semibold text-gray-400">
                            {names.length}
                          </span>
                        </div>

                        {names.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {names.map((name, idx) => (
                              <span
                                key={`${phase.key}-${name}-${idx}`}
                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${phase.badgeStyle}`}
                              >
                                {name}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs italic text-gray-400">None assigned</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}