"use client";

import TeamCampRoster from "@/components/TeamCampRoster";

export default function AdminTeamRosterPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Team Camp Roster & Placement
        </h1>
        <p className="text-sm text-gray-500">
          Click any registered team member to view their camp availability, strengths, and assign their department.
        </p>
      </div>

      <TeamCampRoster canAssign={true} />
    </div>
  );
}