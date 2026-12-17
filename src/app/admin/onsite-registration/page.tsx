"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAdminRole } from "@/lib/useAdminRole";
import {
  Search,
  CheckCircle2,
  UserPlus,
  Ticket,
  Plus,
  Trash2,
} from "lucide-react";

type RegistrationCategory =
  | "guest"
  | "church"
  | "parent_and_children"
  | "corporate";

interface ChildEntry {
  name: string;
  age: string;
  gender: string;
}

function generateRegistrationCode() {
  const randomDigits = Math.floor(100000 + Math.random() * 900000);
  return `REF-${randomDigits}`;
}

export default function OnsiteCampRegistrationPage() {
  const { role, loading: roleLoading } = useAdminRole();

  // Mode toggle: "checkin" (existing code) vs "walkin" (new on-site registration)
  const [activeTab, setActiveTab] = useState<"checkin" | "walkin">("checkin");

  // Gate Check-in Search
  const [lookupQuery, setLookupQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);

  // Walk-in Registration State
  const [category, setCategory] = useState<RegistrationCategory>("guest");
  const [primaryContactName, setPrimaryContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cityOrBranch, setCityOrBranch] = useState("");
  const [accommodationNeeded, setAccommodationNeeded] = useState(false);
  const [specialNeeds, setSpecialNeeds] = useState("");

  // Church walk-in
  const [churchName, setChurchName] = useState("");
  const [pastorOrLeader, setPastorOrLeader] = useState("");
  const [delegateCount, setDelegateCount] = useState(1);

  // Parent & Kids walk-in
  const [parentAttending, setParentAttending] = useState(true);
  const [emergencyContact, setEmergencyContact] = useState("");
  const [homeAddress, setHomeAddress] = useState("");
  const [personBringingName, setPersonBringingName] = useState("");
  const [personPickingUpName, setPersonPickingUpName] = useState("");
  const [childrenList, setChildrenList] = useState<ChildEntry[]>([
    { name: "", age: "", gender: "Male" },
  ]);

  // Corporate walk-in
  const [organizationName, setOrganizationName] = useState("");
  const [industryOrSector, setIndustryOrSector] = useState("");
  const [staffCount, setStaffCount] = useState(1);

  const [submitting, setSubmitting] = useState(false);
  const [createdCode, setCreatedCode] = useState<string | null>(null);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = lookupQuery.trim();
    if (!q) return;

    setSearching(true);
    const { data, error } = await supabase
      .from("camp_registrations")
      .select("*")
      .or(
        `registration_code.ilike.%${q}%,primary_contact_name.ilike.%${q}%,phone.ilike.%${q}%`
      )
      .order("created_at", { ascending: false })
      .limit(10);

    setSearching(false);
    if (!error && data) {
      setSearchResults(data);
    }
  }

  async function handleMarkCheckedIn(id: string) {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("camp_registrations")
      .update({ checked_in: true, checked_in_at: now })
      .eq("id", id);

    if (error) {
      alert("Error checking in attendee: " + error.message);
      return;
    }

    setSearchResults((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked_in: true, checked_in_at: now } : item
      )
    );
  }

  async function handleWalkinSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setCreatedCode(null);

    let total_attendees = 1;
    let details: Record<string, any> = {};

    if (category === "guest") {
      total_attendees = 1;
      details = {
        city_or_branch: cityOrBranch,
        arrival_date: new Date().toISOString().slice(0, 10),
        accommodation_needed: accommodationNeeded,
        special_needs: specialNeeds || "None",
      };
    } else if (category === "church") {
      total_attendees = Number(delegateCount) || 1;
      details = {
        church_name: churchName,
        pastor_or_leader: pastorOrLeader,
        delegate_count: total_attendees,
        arrival_date: new Date().toISOString().slice(0, 10),
      };
    } else if (category === "parent_and_children") {
      total_attendees = childrenList.length + (parentAttending ? 1 : 0);
      details = {
        parent_attending: parentAttending,
        emergency_contact: emergencyContact,
        home_address: homeAddress,
        transport_mode: "self_dropoff",
        person_bringing: personBringingName,
        person_picking_up: personPickingUpName,
        special_needs: specialNeeds || "None",
        children: childrenList,
      };
    } else if (category === "corporate") {
      total_attendees = Number(staffCount) || 1;
      details = {
        organization_name: organizationName,
        industry_or_sector: industryOrSector,
        staff_count: total_attendees,
      };
    }

    const registration_code = generateRegistrationCode();

    const { error } = await supabase.from("camp_registrations").insert({
      registration_code,
      category,
      primary_contact_name: primaryContactName,
      email: email || "onsite@therefineryinternational.com",
      phone,
      total_attendees,
      details,
      checked_in: true,
      checked_in_at: new Date().toISOString(),
      registered_onsite: true,
    });

    setSubmitting(false);

    if (error) {
      alert("Failed to save on-site registration: " + error.message);
      return;
    }

    setCreatedCode(registration_code);
    setPrimaryContactName("");
    setPhone("");
    setEmail("");
    setSpecialNeeds("");
  }

  if (roleLoading) {
    return <div className="p-8 text-sm text-gray-500">Checking access...</div>;
  }

  if (!role) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        Your account does not have an assigned admin role. Contact the main administrator.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          On-Site Camp Ground Desk
        </h1>
        <p className="text-sm text-gray-500">
          Verify existing registration codes at the gate or register walk-in attendees on-site.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-3 rounded-2xl bg-gray-100 p-1.5">
        <button
          type="button"
          onClick={() => setActiveTab("checkin")}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition ${
            activeTab === "checkin"
              ? "bg-orange-500 text-white shadow-sm"
              : "text-gray-700 hover:bg-white/60"
          }`}
        >
          <Search size={16} />
          1. Gate Code Verification
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("walkin")}
          className={`flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-semibold transition ${
            activeTab === "walkin"
              ? "bg-orange-500 text-white shadow-sm"
              : "text-gray-700 hover:bg-white/60"
          }`}
        >
          <UserPlus size={16} />
          2. New On-Site Walk-In
        </button>
      </div>

      {/* TAB 1: GATE CHECK-IN */}
      {activeTab === "checkin" && (
        <div className="space-y-4 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row">
            <input
              type="text"
              placeholder="Enter REF-XXXXXX code, full name, or phone..."
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm font-medium text-gray-900 placeholder:text-gray-400 focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={searching}
              className="rounded-xl bg-orange-500 px-6 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {searching ? "Searching..." : "Verify Code"}
            </button>
          </form>

          <div className="space-y-3 pt-2">
            {searchResults.map((reg) => (
              <div
                key={reg.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-gray-200 p-4 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-sm font-extrabold text-orange-600">
                      {reg.registration_code}
                    </span>
                    <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-semibold capitalize text-gray-700">
                      {reg.category.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs font-bold text-gray-900">
                      ({reg.total_attendees} attendee{reg.total_attendees > 1 ? "s" : ""})
                    </span>
                  </div>
                  <p className="mt-1 text-base font-bold text-gray-900">
                    {reg.primary_contact_name}
                  </p>
                  <p className="text-xs text-gray-600">
                    {reg.phone} &bull; {reg.email}
                  </p>
                </div>

                {reg.checked_in ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-4 py-2 text-xs font-bold text-green-700">
                    <CheckCircle2 size={15} /> Checked In
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleMarkCheckedIn(reg.id)}
                    className="rounded-xl bg-green-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-green-700"
                  >
                    Confirm & Check In
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: WALK-IN ON-SITE REGISTRATION */}
      {activeTab === "walkin" && (
        <div className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm space-y-5">
          {createdCode && (
            <div className="rounded-2xl border-2 border-dashed border-green-300 bg-green-50 p-4 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-green-700">
                <Ticket size={15} /> Registered & Checked In On-Site
              </div>
              <p className="mt-1 font-mono text-3xl font-extrabold text-gray-900">
                {createdCode}
              </p>
              <p className="mt-1 text-xs text-gray-600">
                Give this code to the attendee for camp identification.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { id: "guest", label: "Guest" },
              { id: "church", label: "Church Group" },
              { id: "parent_and_children", label: "Parent & Kids" },
              { id: "corporate", label: "Corporate" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategory(tab.id as RegistrationCategory)}
                className={`rounded-xl border py-2.5 text-xs font-semibold transition ${
                  category === tab.id
                    ? "border-orange-500 bg-orange-500 text-white"
                    : "border-gray-200 bg-gray-50 text-gray-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleWalkinSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <input
                required
                placeholder="Full Name"
                value={primaryContactName}
                onChange={(e) => setPrimaryContactName(e.target.value)}
                className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
              />
              <input
                required
                type="tel"
                placeholder="Phone Number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
              />
              <input
                type="email"
                placeholder="Email (Optional on-site)"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
              />
            </div>

            {category === "guest" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <input
                  required
                  placeholder="City / State"
                  value={cityOrBranch}
                  onChange={(e) => setCityOrBranch(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
                <input
                  placeholder="Special / Medical Needs (Optional)"
                  value={specialNeeds}
                  onChange={(e) => setSpecialNeeds(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={accommodationNeeded}
                    onChange={(e) => setAccommodationNeeded(e.target.checked)}
                    className="h-4 w-4 accent-orange-500"
                  />
                  Requires camp accommodation
                </label>
              </div>
            )}

            {category === "church" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <input
                  required
                  placeholder="Church Name"
                  value={churchName}
                  onChange={(e) => setChurchName(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
                <input
                  required
                  placeholder="Pastor / Leader"
                  value={pastorOrLeader}
                  onChange={(e) => setPastorOrLeader(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
                <input
                  required
                  type="number"
                  min={1}
                  placeholder="Delegates"
                  value={delegateCount}
                  onChange={(e) => setDelegateCount(Number(e.target.value))}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
              </div>
            )}

            {category === "parent_and_children" && (
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={parentAttending}
                    onChange={(e) => setParentAttending(e.target.checked)}
                    className="h-4 w-4 accent-orange-500"
                  />
                  Parent is also staying at the camp
                </label>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    required
                    placeholder="Emergency Contact Phone"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                  />
                  <input
                    required
                    placeholder="Home Address"
                    value={homeAddress}
                    onChange={(e) => setHomeAddress(e.target.value)}
                    className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                  />
                  <input
                    required
                    placeholder="Person Bringing Child(ren)"
                    value={personBringingName}
                    onChange={(e) => setPersonBringingName(e.target.value)}
                    className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                  />
                  <input
                    required
                    placeholder="Person Picking Up Child(ren)"
                    value={personPickingUpName}
                    onChange={(e) => setPersonPickingUpName(e.target.value)}
                    className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                  />
                </div>

                {childrenList.map((child, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2">
                    <input
                      required
                      placeholder="Child Name"
                      value={child.name}
                      onChange={(e) => {
                        const copy = [...childrenList];
                        copy[idx].name = e.target.value;
                        setChildrenList(copy);
                      }}
                      className="col-span-6 rounded-xl border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                    <input
                      required
                      type="number"
                      min={5}
                      max={17}
                      placeholder="Age"
                      value={child.age}
                      onChange={(e) => {
                        const copy = [...childrenList];
                        copy[idx].age = e.target.value;
                        setChildrenList(copy);
                      }}
                      className="col-span-2 rounded-xl border border-gray-300 px-2.5 py-2 text-sm text-gray-900"
                    />
                    <select
                      value={child.gender}
                      onChange={(e) => {
                        const copy = [...childrenList];
                        copy[idx].gender = e.target.value;
                        setChildrenList(copy);
                      }}
                      className="col-span-3 rounded-xl border border-gray-300 px-2.5 py-2 text-sm text-gray-900"
                    >
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                    {childrenList.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setChildrenList(childrenList.filter((_, i) => i !== idx))
                        }
                        className="col-span-1 flex items-center justify-center text-red-500"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                ))}

                <button
                  type="button"
                  onClick={() =>
                    setChildrenList([
                      ...childrenList,
                      { name: "", age: "", gender: "Male" },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600"
                >
                  <Plus size={14} /> Add Another Child
                </button>
              </div>
            )}

            {category === "corporate" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <input
                  required
                  placeholder="Organization Name"
                  value={organizationName}
                  onChange={(e) => setOrganizationName(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
                <input
                  required
                  placeholder="Industry / Sector"
                  value={industryOrSector}
                  onChange={(e) => setIndustryOrSector(e.target.value)}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
                <input
                  required
                  type="number"
                  min={1}
                  placeholder="Staff Count"
                  value={staffCount}
                  onChange={(e) => setStaffCount(Number(e.target.value))}
                  className="rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm text-gray-900"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-orange-500 py-3 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"
            >
              {submitting
                ? "Registering..."
                : "Register & Check In On-Site Attendee"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}