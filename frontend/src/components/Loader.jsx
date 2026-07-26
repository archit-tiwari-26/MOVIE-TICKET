export default function Loader({ text = "Loading..." }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-3">
      <div className="w-8 h-8 border-2 border-[#2a2d3a] border-t-indigo-500 rounded-full animate-spin" />
      <p className="text-sm text-[#8b8fa8]">{text}</p>
    </div>
  );
}
