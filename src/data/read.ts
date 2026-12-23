import list from "../../public/data/events.json";
import type { EventFile } from "../engine/messages";
/** The scored waves, read when the pages are built. */
export const events = list as unknown as EventFile[];
export const fresh = events.filter((e) => e.group === "fresh");
export const waveOf = (id: number) => { const e = events.find((x) => x.id === id); if (!e) throw new Error(`No wave ${id}`); return e; };
