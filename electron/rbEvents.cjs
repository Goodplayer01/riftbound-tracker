// How Riot's event platform (events.playriftbound.com, the "Events" page on playriftbound.com) is asked, by the app and by
// scripts/bake_meta.mjs. Its endpoint only runs persisted queries by id; ids are the sha256 of the query body in the site's
// query manifest and pinned here. When Riot changes the search query the Store tab says the search is not reachable; when
// only the organizer query changes, stores keep their events without contacts. Then copy the new ids from the manifest
// chunk of the events page.
const EVENTS_URL = 'https://events.playriftbound.com/api/gql'
const QUERIES = {
  search: { name: 'CompeteTournamentSearch', hash: '868030f676276bec926c740aada7129713d4097f6e2dd7c3a0451c4fb43852eb' },
  organizer: { name: 'OrganizerSummary', hash: '3c1b5c84a25e8c304922e4130a99a196e6eac6c90d740690ba1afd0f040010cf' },
  // One event with its registered players, pairings, game results and standings (the public event page; no login needed).
  event: { name: 'GetCompeteTournamentForRiftboundPlayer', hash: '8e2ea589083e8d44d76670224074d45fa5ad562dc209cb757786b256e84aa191' },
}

/** What Riot answers to one of the queries. Throws with Riot's own message, or with what went wrong on the way. */
async function askRiot(op, variables, { version, agent }) {
  const { name, hash } = QUERIES[op]
  const res = await fetch(EVENTS_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/graphql-response+json,application/json;q=0.9',
      // The endpoint rejects requests without Apollo client headers.
      'apollographql-client-name': 'Esports Web',
      'apollographql-client-version': version,
      'User-Agent': agent,
    },
    body: JSON.stringify({ operationName: name, variables, extensions: { persistedQuery: { version: 1, sha256Hash: hash } } }),
    signal: AbortSignal.timeout(20000),
  })
  const json = await res.json().catch(() => null)
  // The profile of a store without a phone number comes with an error about that, and with everything else there is.
  const enough = op === 'organizer' && json?.data?.organizerSummary
  if (!res.ok || !json || (json.errors?.length && !enough)) throw new Error(json?.errors?.[0]?.message || 'HTTP ' + res.status)
  return json.data
}

module.exports = { askRiot }
