import { Anchor, ShieldCheck, Waves } from 'lucide-react'
import type { DiveStatus } from '../types/manifest.ts'

/** Colour, icon and word always appear together, so status survives glare and colour blindness. */
export const STATUS = {
  pier: { label: 'Pier', countLabel: 'Checked In', icon: Anchor, solid: 'bg-pier border-pier text-white', text: 'text-pier' },
  out: { label: 'Out', countLabel: 'Boarded / Out', icon: Waves, solid: 'bg-out border-out text-white', text: 'text-out' },
  returned: { label: 'Returned', countLabel: 'Returned / Safe', icon: ShieldCheck, solid: 'bg-returned border-returned text-white', text: 'text-returned' },
} as const satisfies Record<DiveStatus, unknown>

export const STATUS_ORDER: DiveStatus[] = ['pier', 'out', 'returned']

export const TEAM_BG: Record<string, string> = {
  A: 'bg-team-a', B: 'bg-team-b', C: 'bg-team-c', D: 'bg-team-d', E: 'bg-team-e', F: 'bg-team-f', G: 'bg-team-g', H: 'bg-team-h',
}
