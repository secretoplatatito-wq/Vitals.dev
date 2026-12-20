import {
  Code2,
  Compass,
  FolderKanban,
  Image,
  Layers,
  LayoutGrid,
  Palette,
  Shield,
  Smartphone,
  Sparkles,
  TerminalSquare,
  Utensils,
} from 'lucide-react';

export function CategoryIcon({
  name,
  className = 'w-5 h-5',
  style,
}: {
  name?: string | null;
  className?: string;
  style?: React.CSSProperties;
}) {
  switch (name) {
    case 'Image':
      return <Image className={className} style={style} />;
    case 'LayoutGrid':
      return <LayoutGrid className={className} style={style} />;
    case 'Smartphone':
      return <Smartphone className={className} style={style} />;
    case 'TerminalSquare':
      return <TerminalSquare className={className} style={style} />;
    case 'Compass':
      return <Compass className={className} style={style} />;
    case 'Utensils':
      return <Utensils className={className} style={style} />;
    case 'Code2':
      return <Code2 className={className} style={style} />;
    case 'Shield':
      return <Shield className={className} style={style} />;
    case 'FolderKanban':
      return <FolderKanban className={className} style={style} />;
    case 'Layers':
      return <Layers className={className} style={style} />;
    case 'Palette':
      return <Palette className={className} style={style} />;
    default:
      return <Sparkles className={className} style={style} />;
  }
}
