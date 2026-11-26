// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isValidFileName, validateNewTicket } from './validation.js';

const valid = {
  subject: 'Printer queue stuck',
  description: 'Fourteen jobs stuck on Error - Printing since 9:10.',
  category: 'Printing',
  priority: 'P3',
};

describe('validateNewTicket', () => {
  it('accepts a complete ticket', () => {
    expect(validateNewTicket(valid)).toEqual({});
  });

  it('asks for a subject, description, category and priority', () => {
    expect(Object.keys(validateNewTicket({})).sort()).toEqual(['category', 'description', 'priority', 'subject']);
  });

  it('rejects subjects that are too short or too long', () => {
    expect(validateNewTicket({ ...valid, subject: 'help' }).subject).toMatch(/at least/);
    expect(validateNewTicket({ ...valid, subject: 'x'.repeat(121) }).subject).toMatch(/under/);
  });

  it('rejects unknown categories and priorities', () => {
    const errors = validateNewTicket({ ...valid, category: 'Coffee machine', priority: 'P0' });
    expect(errors.category).toBeDefined();
    expect(errors.priority).toBeDefined();
  });

  it('limits attachments to five valid file names', () => {
    expect(validateNewTicket({ ...valid, attachments: ['a.png', 'b.png', 'c.png', 'd.png', 'e.png', 'f.png'] }).attachments).toBeDefined();
    expect(validateNewTicket({ ...valid, attachments: ['../../etc/passwd'] }).attachments).toBeDefined();
    expect(validateNewTicket({ ...valid, attachments: ['vpn-error 10.42.png'] })).toEqual({});
  });
});

describe('isValidFileName', () => {
  it('accepts ordinary names and refuses paths', () => {
    expect(isValidFileName('Q-3318-T14.pdf')).toBe(true);
    expect(isValidFileName(['C:', 'temp', 'x.pdf'].join('/'))).toBe(false);
    expect(isValidFileName('noextension')).toBe(false);
  });
});
