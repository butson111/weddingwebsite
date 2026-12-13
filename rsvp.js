'use strict';

// IMPORTANT: After deploying your Cloudflare Worker, replace this placeholder
// with its real /workers.dev URL, WITHOUT a trailing slash.
// Example: https://jz-wedding-rsvp-api.your-account.workers.dev
const RSVP_API_URL = 'https://jz-wedding-rsvp-api.use-jaygalvan.workers.dev';

const $ = (id) => document.getElementById(id);
const steps = ['stepSearch', 'stepMatches', 'stepGuests', 'stepFinished'];
let searchedName = '';
let selectedFamily = null;
let currentInvitation = null;
let postRsvpMessageToken = null;

function showStep(id) {
  steps.forEach((step) => { $(step).hidden = step !== id; });
  // The permanent card envelope and completion symbol should never appear together.
  $('rsvpCard').classList.toggle('is-finished', id === 'stepFinished');
  clearNotice();
}

function clearNotice() {
  $('alertMessage').hidden = true;
  $('alertMessage').textContent = '';
}

function notice(text, isInfo = false) {
  const alert = $('alertMessage');
  alert.textContent = text;
  alert.classList.toggle('info', isInfo);
  alert.hidden = false;
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = busy ? 'Please wait…' : label;
}

function configured() {
  try {
    const parsed = new URL(RSVP_API_URL);
    return parsed.protocol === 'https:' && !parsed.hostname.includes('YOUR-WORKER-');
  } catch (_) { return false; }
}

async function api(path, payload) {
  let response;
  try { response = await fetch(RSVP_API_URL + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    cache: 'no-store'
  }); } catch (_) { throw new Error("We couldn't reach the RSVP service."); }
  let result;
  try { result = await response.json(); }
  catch (_) { throw new Error('The RSVP service returned an unexpected response. Please try again.'); }
  if (!response.ok) {
    const error = new Error(result.error || 'The RSVP service is temporarily unavailable.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function finish(kind, messageToken = null, anyYes = true) {
  showStep('stepFinished');
  postRsvpMessageToken = kind === 'saved' ? messageToken : null;
  $('messageText').value = '';
  $('messageFeedback').hidden = true;
  $('messageFeedback').textContent = '';
  $('postRsvpMessage').hidden = !postRsvpMessageToken;
  $('finishedSignature').hidden = kind !== 'saved';
  if (kind === 'already') {
    $('finishedSymbol').textContent = '♡';
    $('finishedTitle').textContent = 'Your RSVP is already recorded';
    $('finishedMessage').textContent = 'This invitation has already been submitted, so the attendance choices cannot be changed online. Please contact Jayson or Zenia directly if you need to request an update.';
  } else if (!anyYes) {
    $('finishedSymbol').textContent = '♡';
    $('finishedTitle').textContent = 'We’re Sorry to Miss You!';
    $('finishedMessage').textContent = 'While we’re saddened that you won’t be able to join us on our special day, we truly appreciate you taking the time to respond. You’ll be with us in spirit, and we hope to celebrate with you another time.';
  } else {
    $('finishedSymbol').textContent = '♡';
    $('finishedTitle').textContent = 'Thank You for Your RSVP!';
    $('finishedMessage').textContent = 'We are so excited to celebrate our special day with you! We look forward to seeing you on March 6, 2027.';
  }
}

function renderMatches(matches) {
  const list = $('matchList');
  list.replaceChildren();
  for (const match of matches) {
    const button = element('button', 'match-option');
    button.type = 'button';
    button.append(
      element('strong', '', match.matchedName),
      element('span', '', (match.invitedCount ?? 'Several') + (Number(match.invitedCount) === 1 ? ' invited seat' : ' invited seats') + (match.submitted ? ' · RSVP completed' : ' · Review invitation'))
    );
    button.addEventListener('click', async () => {
      selectedFamily = match.householdId;
      await openInvitation();
    });
    list.append(button);
  }
  showStep('stepMatches');
}

async function openInvitation() {
  const buttons = [...document.querySelectorAll('.match-option')];
  buttons.forEach((button) => { button.disabled = true; });
  try {
    const invitation = await api('/api/invitation', { searchName: searchedName, householdId: selectedFamily });
    if (invitation.submitted) { finish('already'); return; }
    currentInvitation = invitation;
    renderInvitation(invitation);
    showStep('stepGuests');
  } catch (error) {
    notice(error.message);
  } finally {
    buttons.forEach((button) => { button.disabled = false; });
  }
}

function refreshAttendance(row, checkbox, stateLabel) {
  row.classList.toggle('is-declined', !checkbox.checked);
  stateLabel.textContent = checkbox.checked ? 'YES' : 'NO';
  const seatNameInput = row.querySelector('.seat-name-input');
  if (seatNameInput) {
    seatNameInput.readOnly = !checkbox.checked;
    seatNameInput.setAttribute('aria-disabled', String(!checkbox.checked));
  }
}

// Two or more name parts are required for names entered by guests. This
// applies to both replacement guests and unnamed invitation seats.
function isFullGuestName(value) {
  if (typeof value !== 'string' || /[\r\n,;|&+\/\\]/.test(value)
      || /\b(?:and|plus|with)\b/i.test(value)) return false;
  const name = value.replace(/\s+/g, ' ').trim();
  return name.length >= 2 && name.length <= 100
    && !/[\x00-\x1f\x7f<>]/.test(name)
    && name.split(' ').length >= 2
    && name.split(' ').every((part) => /\p{L}/u.test(part));
}

function invalidFullName(input, message) {
  input.setAttribute('aria-invalid', 'true');
  notice(message);
  input.focus();
  return false;
}

// The Worker should return guest.replaceable (true/false or 1/0) per named
// guest. Until it does, honor the existing household-level allowReplacements
// so prior invitations keep working. Unnamed seats cannot be replaced again.
function isGuestReplaceable(guest, invitation = currentInvitation) {
  if (!guest.fullName) return false;
  const value = guest.replaceable ?? guest.allowReplacement;
  if (value !== null && value !== undefined) {
    return value === true || value === 1 ||
      (typeof value === 'string' && /^(?:1|true|yes)$/i.test(value.trim()));
  }
  return Boolean(invitation?.allowReplacements);
}

// Accept a Philippine mobile in 09XXXXXXXXX, 639XXXXXXXXX or +639XXXXXXXXX
// format; save all valid numbers consistently as 11 digits starting with 09.
function normalizeContactNumber(value) {
  if (typeof value !== 'string') return '';
  const raw = value.trim();
  if (!raw || !/^[+\d\s().-]+$/.test(raw)) return '';
  let number = raw.replace(/[\s().-]/g, '');
  if (/^(?:\+63|63)9\d{9}$/.test(number)) number = '0' + number.replace(/^\+?63/, '');
  return /^09\d{9}$/.test(number) ? number : '';
}

// The attending total includes both accepted invited seats and any added
// replacement guests, which are affirmative attendees even without a toggle.
function refreshContactRequirement() {
  const anyoneAttending = [...document.querySelectorAll('.attendance-toggle')]
    .some((toggle) => toggle.checked)
    || [...document.querySelectorAll('.extra-name')].some((input) => input.value.trim());
  $('contactField').hidden = !anyoneAttending;
  $('contactNumber').required = anyoneAttending;
  if (!anyoneAttending) $('contactNumber').removeAttribute('aria-invalid');
}

function renderInvitation(invitation) {
  $('familyTitle').textContent = 'YOU ARE INVITED';
  const guestList = $('guestList');
  guestList.replaceChildren();
  $('contactNumber').value = '';
  $('contactNumber').removeAttribute('aria-invalid');
  invitation.guests.forEach((guest, index) => {
    const openSeat = !guest.fullName;
    const row = element('div', 'guest-row' + (openSeat ? ' guest-row-open' : ''));
    const name = element('div', 'attendance-name');
    const slotLabel = openSeat ? 'Guest seat ' + (index + 1) : guest.fullName;
    if (openSeat) {
      // An unnamed invitation seat must be editable where a normal name
      // would appear. The placeholder is only a visual prompt (not data).
      const nameInput = document.createElement('input');
      nameInput.type = 'text';
      nameInput.className = 'seat-name-input';
      nameInput.placeholder = 'Enter full name of guest';
      nameInput.maxLength = 100;
      nameInput.autocomplete = 'off';
      nameInput.autocapitalize = 'words';
      nameInput.dataset.guestId = guest.id;
      nameInput.setAttribute('aria-label', 'Guest seat ' + (index + 1) + ': enter full name of guest');
      nameInput.addEventListener('input', () => nameInput.removeAttribute('aria-invalid'));
      name.append(nameInput);
    } else {
      name.append(element('span', 'named-invitee', guest.fullName));
    }
    const toggle = element('label', 'switch');
    const stateLabel = element('span', 'switch-label');
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.className = 'attendance-toggle';
    input.checked = true;
    input.dataset.guestId = guest.id;
    input.dataset.openSlot = String(openSeat);
    input.dataset.replaceable = String(isGuestReplaceable(guest, invitation));
    input.setAttribute('aria-label', slotLabel + ' will attend');
    const track = element('span', 'switch-track');
    track.setAttribute('aria-hidden', 'true');
    toggle.append(stateLabel, input, track);
    row.append(name, toggle);
    input.addEventListener('change', () => {
      refreshAttendance(row, input, stateLabel);
      input.setAttribute('aria-label', slotLabel + (input.checked ? ' will attend' : ' will not attend'));
      refreshReplacementFields();
    });
    refreshAttendance(row, input, stateLabel);
    guestList.append(row);
  });
  $('confirmSelection').checked = false;
  $('extraGuestList').replaceChildren();
  refreshReplacementFields();
  refreshContactRequirement();
}

// Each declined, replaceable NAMED guest opens exactly one optional seat.
// A declined named guest with replaceable=0 never opens a replacement seat.
// Keep seat IDs attached to inputs so another toggled guest cannot steal a
// previously typed name. Only the backend can enforce this rule reliably.
function refreshReplacementFields() {
  const eligible = [...document.querySelectorAll('.attendance-toggle')]
    .filter((toggle) => !toggle.checked && toggle.dataset.openSlot === 'false' && toggle.dataset.replaceable === 'true');
  const section = $('extraGuestSection');
  const list = $('extraGuestList');
  const saved = new Map([...list.querySelectorAll('.extra-name')].map((input) => [input.dataset.replacesGuestId, input.value]));
  list.replaceChildren();
  section.hidden = eligible.length === 0;
  if (!eligible.length) { refreshContactRequirement(); return; }

  $('extraGuestDescription').textContent = eligible.length === 1
    ? 'You may invite one replacement guest in this available seat, or leave it blank.'
    : 'You may enter up to ' + eligible.length + ' replacement guest names, or leave them blank.';

  for (const [index, toggle] of eligible.entries()) {
    const row = element('div', 'extra-row');
    const name = currentInvitation.guests.find((guest) => String(guest.id) === toggle.dataset.guestId)?.fullName || ('Guest ' + (index + 1));
    const label = element('label', 'extra-label', 'Replacement for ' + name + ' (optional)');
    const input = document.createElement('input');
    input.type = 'text';
    input.placeholder = 'Enter full name of guest';
    input.maxLength = 100;
    input.className = 'extra-name';
    input.dataset.replacesGuestId = toggle.dataset.guestId;
    input.value = saved.get(toggle.dataset.guestId) || '';
    input.setAttribute('aria-label', 'Replacement for ' + name + ': full name (optional)');
    input.addEventListener('input', () => { input.removeAttribute('aria-invalid'); refreshContactRequirement(); });
    label.htmlFor = 'replacement-' + index;
    input.id = 'replacement-' + index;
    row.append(label, input);
    list.append(row);
  }
  refreshContactRequirement();
}

$('searchForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = $('guestSearch').value.replace(/\s+/g, ' ').trim();
  if (name.length < 2) { notice('Please enter the full name written on your invitation.'); return; }
  if (!configured()) { notice('The new RSVP service has not been connected yet. Please check back soon.'); return; }
  searchedName = name;
  clearNotice();
  setBusy($('searchButton'), true, 'Find my invitation');
  try {
    const result = await api('/api/lookup', { name });
    if (!result.matches.length) {
      notice('We couldn’t find that name. Please try the full name on the invitation, or contact Jayson or Zenia.');
    } else {
      renderMatches(result.matches);
    }
  } catch (error) {
    notice(error.message);
  } finally {
    setBusy($('searchButton'), false, 'Find my invitation');
  }
});

$('contactNumber').addEventListener('input', () => $('contactNumber').removeAttribute('aria-invalid'));

$('backToSearch').addEventListener('click', () => showStep('stepSearch'));
$('backToMatches').addEventListener('click', () => showStep('stepMatches'));

$('responseForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!currentInvitation) return;
  const toggles = [...document.querySelectorAll('.attendance-toggle')];
  const attendance = toggles.map((toggle) => {
    const entry = { guestId: toggle.dataset.guestId, attending: toggle.checked };
    const openName = [...document.querySelectorAll('.seat-name-input')]
      .find((input) => input.dataset.guestId === toggle.dataset.guestId);
    if (openName) entry.guestName = toggle.checked ? openName.value.replace(/\s+/g, ' ').trim() : '';
    return entry;
  });
  for (const input of document.querySelectorAll('.seat-name-input')) {
    const choice = attendance.find((entry) => entry.guestId === input.dataset.guestId);
    if (choice.attending && !isFullGuestName(choice.guestName)) {
      invalidFullName(input, 'Please enter the first and last name for each unnamed guest who will attend, or switch their attendance to NO.');
      return;
    }
  }
  const extras = [];
  const replacementSelections = [];
  for (const input of document.querySelectorAll('.extra-name')) {
    const name = input.value.replace(/\s+/g, ' ').trim();
    if (name && !isFullGuestName(name)) {
      invalidFullName(input, 'Replacement guests must have a first and last name. For example, Juan Ramos. You can also leave a replacement field blank.');
      return;
    }
    if (name) {
      extras.push(name); // Backwards compatible with the current Worker.
      replacementSelections.push({ guestId: input.dataset.replacesGuestId, guestName: name });
    }
  }
  const phoneInput = $('contactNumber');
  const anyYes = attendance.some((entry) => entry.attending) || extras.length > 0;
  const contactNumber = anyYes ? normalizeContactNumber(phoneInput.value) : '';
  if (anyYes && !contactNumber) {
    invalidFullName(phoneInput, 'Please enter a Philippine mobile number with 11 digits starting with 09 (or +639XXXXXXXXX).');
    return;
  }
  phoneInput.value = contactNumber;
  if (!$('confirmSelection').checked) { notice('Please confirm that you have reviewed all attendance choices.'); return; }
  clearNotice();
  setBusy($('submitButton'), true, 'Submit our RSVP');
  try {
    const response = await api('/api/respond', {
      householdId: selectedFamily,
      searchName: searchedName,
      attendance,
      additionalGuests: extras, // Keep this key for the already deployed API.
      replacementSelections, // NEW: backend must verify replaceable per guestId.
      contactNumber // NEW: backend must validate and store this phone number.
    });
    // Use the validated submission, including any replacement guests.
    if (response.saved) finish('saved', response.messageToken || null, anyYes);
  } catch (error) {
    if (error.status === 409) finish('already');
    else notice(error.message);
  } finally {
    setBusy($('submitButton'), false, 'Submit our RSVP');
  }
});


// The RSVP is already final when this optional note appears. The Worker signs
// a short-lived token so only the newly submitting family can add this note.
$('messageForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!postRsvpMessageToken) return;
  const message = $('messageText').value.trim();
  if (!message) { notice('Type a short message, or choose No thanks.'); return; }
  if (message.length > 1000) { notice('Please keep your message under 1,000 characters.'); return; }
  clearNotice();
  setBusy($('sendMessageButton'), true, 'Send our message');
  try {
    const response = await api('/api/message', {
      householdId: selectedFamily, messageToken: postRsvpMessageToken, message
    });
    if (response.saved) {
      postRsvpMessageToken = null;
      $('postRsvpMessage').hidden = true;
      $('messageFeedback').textContent = 'Your message has been saved. Thank you for sharing your wishes!';
      $('messageFeedback').hidden = false;
    }
  } catch (error) {
    notice(error.message + ' Your RSVP is already recorded; you can still leave this page.');
  } finally {
    setBusy($('sendMessageButton'), false, 'Send our message');
  }
});

$('skipMessageButton').addEventListener('click', () => {
  postRsvpMessageToken = null;
  $('postRsvpMessage').hidden = true;
  $('messageFeedback').textContent = 'Thank you for responding!';
  $('messageFeedback').hidden = false;
  clearNotice();
});
