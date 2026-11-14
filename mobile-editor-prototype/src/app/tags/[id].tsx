import { useLocalSearchParams } from 'expo-router';
import { EditTagsSheet } from '../../features/notes/tags/edit-tags-sheet';

export default function EditTagsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditTagsSheet key={id} noteId={id} />;
}
