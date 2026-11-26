import { CATEGORIES, PRIORITIES, type NewTicketInput } from './models.js';

export const LIMITS = {
  subjectMin: 6,
  subjectMax: 120,
  descriptionMin: 15,
  descriptionMax: 4000,
  replyMax: 4000,
  attachmentsMax: 5,
} as const;

const FILE_NAME = /^[\w ().,'-]{1,100}\.[a-z0-9]{2,5}$/i;

export function isValidFileName(name: unknown): name is string {
  return typeof name === 'string' && FILE_NAME.test(name);
}

/** Field errors for a new ticket; an empty object means valid. Shared by the form and the API. */
export function validateNewTicket(input: Partial<Record<keyof NewTicketInput, unknown>>): Record<string, string> {
  const errors: Record<string, string> = {};
  const subject = typeof input.subject === 'string' ? input.subject.trim() : '';
  const description = typeof input.description === 'string' ? input.description.trim() : '';
  if (!subject) errors.subject = 'Add a short summary of the problem.';
  else if (subject.length < LIMITS.subjectMin) errors.subject = `Use at least ${LIMITS.subjectMin} characters.`;
  else if (subject.length > LIMITS.subjectMax) errors.subject = `Keep it under ${LIMITS.subjectMax} characters.`;
  if (!description) errors.description = 'Tell us what happened and what you have tried.';
  else if (description.length < LIMITS.descriptionMin) errors.description = `Add a little more detail (at least ${LIMITS.descriptionMin} characters).`;
  else if (description.length > LIMITS.descriptionMax) errors.description = `Keep it under ${LIMITS.descriptionMax} characters.`;
  if (!CATEGORIES.includes(input.category as never)) errors.category = 'Choose a category.';
  if (!PRIORITIES.includes(input.priority as never)) errors.priority = 'Choose how urgent this is.';
  if (input.deviceId !== undefined && input.deviceId !== '' && typeof input.deviceId !== 'string') errors.deviceId = 'Choose a device from the list.';
  if (input.attachments !== undefined) {
    if (!Array.isArray(input.attachments) || input.attachments.length > LIMITS.attachmentsMax) {
      errors.attachments = `Attach up to ${LIMITS.attachmentsMax} files.`;
    } else if (!input.attachments.every(isValidFileName)) {
      errors.attachments = 'One of the file names is not valid.';
    }
  }
  return errors;
}
