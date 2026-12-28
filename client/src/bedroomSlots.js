export const BEDROOM_SLOTS = ['9:00 AM', '12:00 PM', '3:00 PM', '6:00 PM', '9:00 PM'];

// Older installs used "12:00 AM" for the midday bucket. Normalize it so the
// alert and the tracker keep using the same five groups.
export const normalizeBedroomSlot = (slot) => (slot === '12:00 AM' ? '12:00 PM' : slot);