/** Tomorrow's anchor task (picked at shutdown); Up next leads with it. */
import { getKv, setKv } from "@/src/lib/sqlite";

export const getAnchor = (day: string) => getKv(`anchor.${day}`);
export const setAnchor = (day: string, taskId: string) => setKv(`anchor.${day}`, taskId);
