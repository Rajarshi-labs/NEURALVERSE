import SpacetimeExperience from '../spacetime/SpacetimeExperience';

type Props = {
  onBack: () => void;
  onImmersive: () => void;
};

export default function ModeA({ onBack, onImmersive }: Props) {
  return <SpacetimeExperience onBack={onBack} onImmersive={onImmersive} />;
}
