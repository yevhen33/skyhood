import * as z from 'zod/mini';

const personShape = {
  id: z.string(),
  username: z.nullable(z.string()),
  display_name: z.nullable(z.string()),
  avatar: z.optional(z.nullable(z.string()))
};

export const foundPeopleSchema = z.array(z.object(personShape));

export const RELATIONS = [
  'request_received',
  'request_sent',
  'friend',
  'hidden_from',
  'blocked'
] as const;

export const connectionsSchema = z.array(z.object({ ...personShape, relation: z.enum(RELATIONS) }));

export type Person = z.output<typeof foundPeopleSchema>[number];
export type Connection = z.output<typeof connectionsSchema>[number];
export type Relation = Connection['relation'];

/** The name to show. A username can be missing only for someone who removed theirs. */
export function personName(person: Person): string {
  return person.display_name ?? person.username ?? '…';
}
