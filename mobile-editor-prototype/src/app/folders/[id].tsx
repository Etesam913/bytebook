import { useLocalSearchParams } from 'expo-router';
import { NotesList } from '../../features/notes/notes-list';

export default function FolderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NotesList key={id} folderId={id} />;
}
