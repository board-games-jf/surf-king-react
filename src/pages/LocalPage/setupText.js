import intl from 'react-intl-universal'

const english = {
    "recovery": "Local match recovery",
    "incompatible": "The saved match uses an incompatible version.",
    "corrupt": "The saved match could not be read.",
    "retained": "Your save has not been deleted.",
    "discard": "Discard saved match",
    "confirmDiscard": "Discard the unreadable local save and start a new match?",
    "confirmLeave": "Leave this room and discard local match progress?",
    "saveWarning": "Local progress could not be saved. You can continue playing, but refreshing may restore an earlier match.",
    "conflictWarning": "The saved match changed in another session. This session will not overwrite it.",
    "clearWarning": "The saved match could not be cleared. Your current match is still open.",
    "discardWarning": "The saved match changed or could not be cleared. Reload to check it again."
}
const homeEnglish = {
    "theme": "Color theme",
    "light": "Light",
    "dark": "Dark",
    "language": "Language",
    "back": "Back home",
    "play": "Play",
    "participants": "Participants",
    "presets": "Participant presets",
    "allHumans": "All humans",
    "allBots": "All bots",
    "player": "Player {number}",
    "human": "Human",
    "easy": "Bot · Easy",
    "medium": "Bot · Medium",
    "hard": "Bot · Hard",
    "yourSeat": "Your seat: Human",
    "controllerChange": "Change controller: {controller}",
    "controllerOptions": "Player controller options",
    "chooseController": "Choose controller for player {number}"
}
const format = (message, values = {}) => message.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ''))
export const setupText = (key, values) => intl.get('ui.local.' + key, values).d(format(english[key], values))
export const localHomeText = (key, values) => intl.get('ui.home.' + key, values).d(format(homeEnglish[key], values))
