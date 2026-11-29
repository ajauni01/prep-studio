import { ClipboardList, FileText, Mic } from 'lucide-react';
import styles from './SignInPreview.module.css';

type Phase = 'ready' | 'opening' | 'returning';

const message: Record<Phase, string> = {
  ready: 'Save new plans to your account and open them on any device.',
  opening: 'Opening Google…',
  returning: 'Checking your Google sign-in…',
};

/** Displays sign-in progress from the parent phase and announces each state to screen readers. */
export default function SignInPreview({ phase }: { phase: Phase }) {
  return (
    <div className={styles.preview}>
      <div key={phase} className={styles.illustration} aria-hidden="true">
        <div className={styles.path}/>
        <span className={styles.tile}><FileText size={21}/></span>
        <span className={`${styles.tile} ${styles.plan}`}><ClipboardList size={29}/></span>
        <span className={`${styles.tile} ${styles.interview}`}><Mic size={21}/></span>
      </div>
      <p className={styles.status} role="status">{message[phase]}</p>
    </div>
  );
}
