const card = (id, label, name = label) => ({ id: 'card-' + id, label, card: name })
export const STUDIO_GROUPS = Object.freeze([
  { id: 'surfer', label: 'Surfer', items: [
    { id: 'surfer-idle', label: 'Idle carving' },
    { id: 'surfer-glide', label: 'Glide' },
    { id: 'surfer-fall', label: 'Fall off board' },
    { id: 'surfer-recovery', label: 'Recovery' },
  ] },
  { id: 'cards', label: 'Cards', items: [
    card('sunburn', 'Sunburn'), card('bigwave', 'Big Wave', 'Big wave'),
    card('tsunami', 'Tsunami'), card('amulet', 'Amulet'), card('stone', 'Stone'),
    card('storm', 'Storm'), card('cyclone', 'Cyclone'), card('island', 'Island'),
    card('energy', 'Energy x2'), card('lifeguard', 'Lifeguard Float', 'Lifeguard float'),
    card('jumping', 'Jumping'), card('current', 'Surf Current'), card('change', 'Change'),
    card('hangloose', 'Hang Loose', 'Hang loose'),
  ] },
  { id: 'environment', label: 'Environment', items: [
    ...['Stone', 'Island', 'Storm', 'Cyclone', 'Shark'].map(name => ({
      id: 'environment-' + name.toLowerCase(), label: name,
      tool: name, ...(name === 'Shark' ? {} : { card: name })
    })),
  ] },
  { id: 'victory', label: 'Victory', items: [
    { id: 'victory-full', label: 'Full sequence' },
    { id: 'victory-wave', label: 'Final wave' },
    { id: 'victory-arrival', label: 'Beach arrival' },
    { id: 'victory-celebrate', label: 'Celebration' },
    { id: 'victory-result', label: 'Champion reveal' },
  ] },
  { id: 'scene', label: 'Scene', items: [{ id: 'scene-setup', label: 'Place & inspect' }] }
])

export function studioSelection(id) {
  for (const group of STUDIO_GROUPS) {
    const item = group.items.find(entry => entry.id === id)
    if (item) return { ...item, group: group.id }
  }
  return { ...STUDIO_GROUPS[0].items[0], group: STUDIO_GROUPS[0].id }
}

export function filterStudioLibrary(query, selectedId) {
  const normalized = String(query ?? '').trim().toLowerCase()
  const groupId = studioSelection(selectedId).group
  if (!normalized) return STUDIO_GROUPS.filter(group => group.id === groupId)
  return STUDIO_GROUPS.map(group => ({
    ...group,
    items: group.items.filter(item => (group.label + ' ' + item.label + ' ' + (item.card || '')).toLowerCase().includes(normalized))
  })).filter(group => group.items.length)
}
