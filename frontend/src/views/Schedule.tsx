/* ===== Smart Content Calendar -- Month/Week/Day/Agenda views with AI scheduling suggestions ===== */
import { SmartCalendar } from '../components/SmartCalendar';
import { Page } from '../components/ui';
import { PageHeader } from '../components/Navigation';

export default function ScheduleView() {
  return (
    <Page>
      <PageHeader
        title="Content Calendar"
        description="View, manage, and schedule your posts across multiple channels"
        secondaryAction={{
          label: 'New Post',
          icon: 'plus',
          onClick: () => null
        }}
      />
      <SmartCalendar />
    </Page>
  );
}
