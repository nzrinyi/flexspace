import { ArrowLeft } from "lucide-react";
import "./flexBack.css";

export function FlexBack({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="flex-back" onClick={onClick}>
      <ArrowLeft size={16} aria-hidden />
      Flex Space
    </button>
  );
}
