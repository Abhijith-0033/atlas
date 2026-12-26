alter table records drop constraint records_entity_check;
alter table records add constraint records_entity_check check (
  entity in (
    'tasks','notes','habits','checkins','subtasks','notifications','folders',
    'vault','vaultNotes','focusSessions','goals','milestones',
    'journalEntries','journalGoals','journalGoalLogs'
  )
);
