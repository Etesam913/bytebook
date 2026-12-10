import { MotionButton } from '@components/buttons';
import { FolderPen } from '@/icons/folder-pen';

export function TreeHeader({
  children,
  onCreateFolder,
}: {
  children: React.ReactNode;
  onCreateFolder: () => void;
}) {
  return (
    <>
      <div className="px-2 py-2 w-full">
        <MotionButton
          scale={{ hover: 1.025, press: 0.975 }}
          className="w-full text-sm text-center flex items-center justify-center"
          onPress={onCreateFolder}
        >
          <FolderPen
            className="will-change-transform"
            width="1rem"
            height="1rem"
          />
          <span>New Folder</span>
        </MotionButton>
      </div>
      {children}
    </>
  );
}
