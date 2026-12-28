import { Layout } from '@enums';
import { CourseNotes } from '@modules/notes';
import { useRouter } from 'next/router';

const CourseNotesPage = () => {
  const { query } = useRouter();
  return <CourseNotes course={query.course as string} />;
};

CourseNotesPage.layout = Layout.FOCUS;

export default CourseNotesPage;
