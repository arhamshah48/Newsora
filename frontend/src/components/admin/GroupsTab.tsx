"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";
import { SwitchBoard } from "./SwitchBoard";
import { call, edit, GROUP_COLORS, optimistic, siteValues, type Group, type Overview, type Person, type SiteSetting } from "./shared";

/** Groups of people who share switches: a group's setting beats the site-wide one; a person's own beats both. */
export default function GroupsTab({ groups, site }: { groups: Group[]; site: Record<string, SiteSetting> }) {
  const qc = useQueryClient();
  const people = useQuery({ queryKey: ["admin", "people"], queryFn: () => call<{ people: Person[] }>("people") });
  const [name, setName] = useState("");
  const [color, setColor] = useState(GROUP_COLORS[0]);
  const make = useMutation({
    mutationFn: () => call<{ id: number }>("groups", { method: "POST", body: JSON.stringify({ name: name.trim(), color }) }),
    onSuccess: () => { setName(""); setColor(GROUP_COLORS[(groups.length + 1) % GROUP_COLORS.length]); qc.invalidateQueries({ queryKey: ["admin"] }); },
  });
  return (
    <div className="space-y-5">
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) make.mutate(); }}
            className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-surface p-4">
        <label className="min-w-[200px] flex-1">
          <span className="text-xs font-medium text-muted">New group</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="For example: Editors, Trial, Field team"
                 className="mt-1 h-9 w-full rounded-md border border-line bg-bg px-3 text-sm text-ink placeholder:text-faint focus:border-accent/60 focus:outline-none" />
        </label>
        <ColorPick value={color} onChange={setColor} label="Group colour" />
        <button className="btn-primary h-9" disabled={!name.trim() || make.isPending}><Plus className="h-4 w-4" aria-hidden /> Make group</button>
        {make.isError && <p className="w-full text-sm text-developing" role="alert">{(make.error as Error).message}</p>}
      </form>

      {!groups.length && (
        <p className="rounded-lg border border-dashed border-line px-4 py-10 text-center text-sm text-muted">
          No groups yet. Make one to give several people the same switches at once, then add people to it here or on the People tab.
        </p>
      )}
      <ul className="space-y-3">
        {groups.map((g) => <GroupCard key={g.id} g={g} site={site} people={people.data?.people ?? []} />)}
      </ul>
      <p className="text-xs text-faint">Each person can be in one group. Their own settings on the People tab still win over the group&apos;s.</p>
    </div>
  );
}

function ColorPick({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex h-9 items-center gap-1.5">
      {GROUP_COLORS.map((c) => (
        <button key={c} type="button" role="radio" aria-checked={value === c} aria-label={c} onClick={() => onChange(c)}
                className={clsx("h-6 w-6 rounded-full border-2 transition-transform", value === c ? "scale-110 border-ink" : "border-transparent")}
                style={{ background: c }} />
      ))}
    </div>
  );
}

function GroupCard({ g, site, people }: { g: Group; site: Record<string, SiteSetting>; people: Person[] }) {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(g.name);
  const [color, setColor] = useState(g.color);
  const [adding, setAdding] = useState("");
  const done = () => qc.invalidateQueries({ queryKey: ["admin"] });
  const save = useMutation({ mutationFn: () => call(`groups/${g.id}`, { method: "PATCH", body: JSON.stringify({ name: name.trim(), color }) }), onSuccess: done });
  const remove = useMutation({ mutationFn: () => call(`groups/${g.id}`, { method: "DELETE" }), onSuccess: done });
  const sw = useMutation({
    mutationFn: (v: { key: string; enabled: boolean | null }) => call(`groups/${g.id}`, { method: "PUT", body: JSON.stringify(v) }),
    ...optimistic<{ key: string; enabled: boolean | null }>(qc, [
      { key: ["admin", "overview"], apply: (d: Overview, v) => edit.groupSwitch(d, g.id, v.key, v.enabled) }]),
  });
  const member = useMutation({
    mutationFn: (v: { id: string; group: number | null }) => call(`people/${v.id}`, { method: "PUT", body: JSON.stringify({ group: v.group }) }),
    ...optimistic<{ id: string; group: number | null }>(qc, [
      { key: ["admin", "people"], apply: (d: { people: Person[] }, v) => edit.personGroup(d, v.id, v.group) }]),
  });
  const members = people.filter((p) => p.groupId === g.id);
  const others = people.filter((p) => p.groupId !== g.id).sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));
  const changes = Object.keys(g.features).length;
  const err = [save, remove, sw, member].find((m) => m.isError)?.error as Error | undefined;
  return (
    <li className="overflow-hidden rounded-lg border border-line bg-surface">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised/40">
        <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: g.color }} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-ink">{g.name}</span>
          <span className="block text-xs text-muted">
            {g.members === 1 ? "1 person" : `${g.members} people`} · {changes ? `${changes} setting${changes === 1 ? "" : "s"} of its own` : "follows the site settings"}
          </span>
        </span>
        <ChevronDown className={clsx("h-4 w-4 text-faint transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      {open && (
        <div className="animate-riseIn space-y-5 border-t border-line bg-bg/60 px-4 py-4">
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-[180px] flex-1">
              <span className="text-xs font-medium text-muted">Name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40}
                     className="mt-1 h-9 w-full rounded-md border border-line bg-surface px-3 text-sm text-ink focus:border-accent/60 focus:outline-none" />
            </label>
            <ColorPick value={color} onChange={setColor} label={`Colour of ${g.name}`} />
            <button className="btn h-9" disabled={save.isPending || !name.trim() || (name.trim() === g.name && color === g.color)} onClick={() => save.mutate()}>Save</button>
            <button className="btn h-9 text-developing" disabled={remove.isPending}
                    onClick={() => { if (confirm(`Delete the group ${g.name}? Its people go back to the site settings.`)) remove.mutate(); }}>
              <Trash2 className="h-4 w-4" aria-hidden /> Delete
            </button>
          </div>

          <div>
            <h3 className="text-sm font-medium text-ink">People in this group</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {!members.length && <li className="text-sm text-muted">No one yet.</li>}
              {members.map((p) => (
                <li key={p.id} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm text-ink">
                  {p.email ?? p.id}
                  <button onClick={() => member.mutate({ id: p.id, group: null })} aria-label={`Remove ${p.email} from ${g.name}`}
                          className="rounded-full p-1 text-faint hover:bg-raised hover:text-ink"><X className="h-3.5 w-3.5" /></button>
                </li>
              ))}
            </ul>
            {others.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                <label className="sr-only" htmlFor={`add-${g.id}`}>Add a person to {g.name}</label>
                <select id={`add-${g.id}`} value={adding} onChange={(e) => setAdding(e.target.value)}
                        className="h-9 min-w-[220px] rounded-md border border-line bg-surface px-2 text-sm text-ink focus:border-accent/60 focus:outline-none">
                  <option value="">Choose a person…</option>
                  {others.map((p) => <option key={p.id} value={p.id}>{p.email}{p.groupId ? " (in another group)" : ""}</option>)}
                </select>
                <button className="btn h-9" disabled={!adding || member.isPending}
                        onClick={() => { member.mutate({ id: adding, group: g.id }); setAdding(""); }}>Add to group</button>
              </div>
            )}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-medium text-ink">What this group can use</h3>
            <SwitchBoard level={1} levels={{ site: siteValues(site), group: g.features }} from={() => "the site setting"}
                         nameFor={g.name} disabled={sw.isPending} onChange={(key, enabled) => sw.mutate({ key, enabled })} />
          </div>
          {err && <p className="text-sm text-developing" role="alert">{err.message}</p>}
        </div>
      )}
    </li>
  );
}
