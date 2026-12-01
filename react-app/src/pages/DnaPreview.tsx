import { Button } from '@svenskaspel/ui/react/button';
import { DNA } from '../data-experience/DNA';
import { dnaPreviewData } from './dna-preview-data';
import '../data-experience/experience.scss';

export function DnaPreview() {
  return (
    <main className="data-experience">
      <aside className="preview-tools" aria-label="Mockdata">
        <strong>Mock · Tipp-DNA</strong>
        <p>Påhittade matcher, tips och resultat · 8 kuponger · 104 matchtips.</p>
        <Button render={<a href="/data" />} variant="outline" size="sm">
          Tillbaka till Data
        </Button>
      </aside>
      <DNA data={dnaPreviewData} />
    </main>
  );
}
