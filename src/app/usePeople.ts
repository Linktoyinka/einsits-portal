import { useMemo } from 'react';
import { useGetCompaniesQuery, useGetPeopleQuery, useGetSessionQuery, type Person } from './api';
import type { Company } from '../../shared/models';

/** Lookup maps for people and companies visible to the signed-in user. */
export function useDirectory() {
  const { data: people } = useGetPeopleQuery();
  const { data: companies } = useGetCompaniesQuery();
  const { data: session } = useGetSessionQuery();
  return useMemo(() => {
    const personById = new Map<string, Person>((people ?? []).map((p) => [p.id, p]));
    const companyById = new Map<string, Company>((companies ?? []).map((c) => [c.id, c]));
    const technicians = (people ?? []).filter((p) => p.role === 'technician' && p.id !== 'sys-monitor');
    return {
      personById,
      companyById,
      companies: companies ?? [],
      technicians,
      me: session?.user,
      isTech: session?.user.role === 'technician',
      name: (id?: string) => (id ? (personById.get(id)?.name ?? 'Former user') : 'Unassigned'),
    };
  }, [people, companies, session]);
}
