"use client";
import { useState, useEffect, useRef } from "react";
import { ArrowRight, Link } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface TimelineItem {
  id: number;
  title: string;
  date: string;
  content: string;
  category: string;
  icon: React.ElementType;
  relatedIds: number[];
  status: "completed" | "in-progress" | "pending";
  energy: number;
}

interface RadialOrbitalTimelineProps {
  timelineData: TimelineItem[];
}

export default function RadialOrbitalTimeline({
  timelineData,
}: RadialOrbitalTimelineProps) {
  const [expandedItems, setExpandedItems] = useState<Record<number, boolean>>(
    {}
  );
  const [rotationAngle, setRotationAngle] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [activeNodeId, setActiveNodeId] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const orbitRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef<Record<number, HTMLButtonElement | null>>({});

  const clearSelection = () => {
    setExpandedItems({});
    setActiveNodeId(null);
    setAutoRotate(true);
  };

  const selectItem = (id: number) => {
    setExpandedItems({ [id]: true });
    setActiveNodeId(id);
    setAutoRotate(false);
    centerViewOnNode(id);
  };

  const handleContainerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === containerRef.current || e.target === orbitRef.current) {
      clearSelection();
    }
  };

  const toggleItem = (id: number) => {
    if (expandedItems[id]) {
      clearSelection();
      return;
    }

    selectItem(id);
  };

  useEffect(() => {
    let rotationTimer: NodeJS.Timeout;

    if (autoRotate) {
      rotationTimer = setInterval(() => {
        setRotationAngle((prev) => {
          const newAngle = (prev + 0.3) % 360;
          return Number(newAngle.toFixed(3));
        });
      }, 50);
    }

    return () => {
      if (rotationTimer) {
        clearInterval(rotationTimer);
      }
    };
  }, [autoRotate]);

  const centerViewOnNode = (nodeId: number) => {
    if (!nodeRefs.current[nodeId]) return;

    const nodeIndex = timelineData.findIndex((item) => item.id === nodeId);
    const totalNodes = timelineData.length;
    const targetAngle = (nodeIndex / totalNodes) * 360;

    setRotationAngle(270 - targetAngle);
  };

  const selectRelativeItem = (currentId: number, direction: 1 | -1) => {
    const currentIndex = timelineData.findIndex((item) => item.id === currentId);
    const fallbackIndex = activeNodeId
      ? timelineData.findIndex((item) => item.id === activeNodeId)
      : 0;
    const baseIndex = currentIndex >= 0 ? currentIndex : Math.max(fallbackIndex, 0);
    const nextIndex = (baseIndex + direction + timelineData.length) % timelineData.length;
    const nextItem = timelineData[nextIndex];
    if (!nextItem) return;

    selectItem(nextItem.id);
    nodeRefs.current[nextItem.id]?.focus();
  };

  const calculateNodePosition = (index: number, total: number) => {
    const angle = ((index / total) * 360 + rotationAngle) % 360;
    const radius = 200;
    const radian = (angle * Math.PI) / 180;

    const x = radius * Math.cos(radian);
    const y = radius * Math.sin(radian);

    const zIndex = Math.round(100 + 50 * Math.cos(radian));
    const opacity = 1;

    return { x, y, angle, zIndex, opacity };
  };

  const getRelatedItems = (itemId: number): number[] => {
    const currentItem = timelineData.find((item) => item.id === itemId);
    return currentItem ? currentItem.relatedIds : [];
  };

  const isRelatedToActive = (itemId: number): boolean => {
    if (!activeNodeId) return false;
    const relatedItems = getRelatedItems(activeNodeId);
    return relatedItems.includes(itemId);
  };

  const getStatusStyles = (status: TimelineItem["status"]): string => {
    switch (status) {
      case "completed":
        return "text-white bg-black border-white";
      case "in-progress":
        return "text-black bg-white border-black";
      case "pending":
        return "text-white bg-black/40 border-white/50";
      default:
        return "text-white bg-black/40 border-white/50";
    }
  };

  return (
    <div
      className="relative w-full h-[70vh] min-h-[500px] flex flex-col items-center justify-center bg-black overflow-hidden"
      ref={containerRef}
      onClick={handleContainerClick}
      tabIndex={-1}
    >
      <div
        className="absolute inset-0 pointer-events-none"
        aria-hidden
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(158,202,131,0.05) 1px, transparent 1px), linear-gradient(to bottom, rgba(158,202,131,0.03) 1px, transparent 1px)",
          backgroundSize: "80px 80px",
          backgroundPosition: "0 0",
          maskImage: "linear-gradient(to bottom, transparent 0%, black 20%, black 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, black 20%, black 100%)",
        }}
      />

      <div className="relative w-full max-w-4xl h-full flex items-center justify-center">
        <div
          className="absolute w-full h-full flex items-center justify-center"
          ref={orbitRef}
          style={{
            perspective: "1000px",
          }}
        >
          <div className="absolute w-[620px] h-[620px] rounded-full bg-[#74C044]/10 blur-3xl" />

          <div className="absolute z-10 flex h-16 w-16 items-center justify-center rounded-full bg-[#3F6F20] shadow-[0_0_40px_rgba(63,111,32,0.42)]">
            <div className="absolute h-20 w-20 rounded-full border border-[#9ECA83]/18 opacity-70"></div>
            <div className="absolute h-24 w-24 rounded-full border border-[#9ECA83]/10 opacity-50"></div>
            <div className="h-8 w-8 rounded-full bg-[#D8DDD3]/78 shadow-[0_0_14px_rgba(216,221,211,0.12)] backdrop-blur-md"></div>
          </div>

          <div className="absolute w-96 h-96 rounded-full bg-[#040604] border border-[#548C31]/55"></div>

          {timelineData.map((item, index) => {
            const position = calculateNodePosition(index, timelineData.length);
            const isExpanded = expandedItems[item.id];
            const isRelated = isRelatedToActive(item.id);
            const Icon = item.icon;

            const nodeStyle = {
              transform: `translate(${Math.round(position.x * 100) / 100}px, ${Math.round(position.y * 100) / 100}px)`,
              zIndex: isExpanded ? 200 : position.zIndex,
              opacity: isExpanded ? 1 : position.opacity,
            };

            return (
              <div
                key={item.id}
                className="absolute cursor-pointer transition-all duration-700"
                style={nodeStyle}
              >
                <button
                  ref={(el) => {
                    nodeRefs.current[item.id] = el;
                  }}
                  type="button"
                  className="relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#9ECA83] focus-visible:ring-offset-2 focus-visible:ring-offset-black"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleItem(item.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
                      e.preventDefault();
                      selectRelativeItem(item.id, 1);
                      return;
                    }

                    if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
                      e.preventDefault();
                      selectRelativeItem(item.id, -1);
                      return;
                    }

                    if (e.key === "Home") {
                      e.preventDefault();
                      const firstItem = timelineData[0];
                      if (!firstItem) return;
                      selectItem(firstItem.id);
                      nodeRefs.current[firstItem.id]?.focus();
                      return;
                    }

                    if (e.key === "End") {
                      e.preventDefault();
                      const lastItem = timelineData[timelineData.length - 1];
                      if (!lastItem) return;
                      selectItem(lastItem.id);
                      nodeRefs.current[lastItem.id]?.focus();
                      return;
                    }

                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleItem(item.id);
                    }
                  }}
                  aria-label={`${item.title}: ${item.content}`}
                  aria-expanded={isExpanded}
                >
                  <div
                    className="absolute rounded-full -inset-1"
                    style={{
                      background: "radial-gradient(circle, rgba(158,202,131,0.24) 0%, rgba(158,202,131,0) 72%)",
                      width: `${item.energy * 0.5 + 40}px`,
                      height: `${item.energy * 0.5 + 40}px`,
                      left: `-${(item.energy * 0.5 + 40 - 40) / 2}px`,
                      top: `-${(item.energy * 0.5 + 40 - 40) / 2}px`,
                    }}
                  ></div>

                  <div
                    className={`
                    w-10 h-10 rounded-full flex items-center justify-center
                    ${
                      isExpanded
                        ? "bg-white text-black"
                        : isRelated
                        ? "bg-white/50 text-black"
                        : "bg-black text-white"
                    }
                    border-2 
                    ${
                      isExpanded
                        ? "border-white shadow-lg shadow-white/30"
                        : isRelated
                        ? "border-[#9ECA83]/70 shadow-[0_0_24px_rgba(116,192,68,0.22)]"
                        : "border-[#9ECA83]/35"
                    }
                    transition-all duration-300 transform
                    ${isExpanded ? "scale-150" : ""}
                  `}
                  >
                    <Icon size={16} />
                  </div>

                  <div
                    className={`
                    absolute top-12 whitespace-nowrap
                    text-sm font-semibold tracking-wider
                    transition-all duration-300
                    ${isExpanded ? "text-white scale-125" : "text-white/70"}
                  `}
                  >
                    {item.title}
                  </div>
                </button>

                {isExpanded && (
                  <Card className="absolute top-20 left-1/2 -translate-x-1/2 w-[min(20rem,calc(100vw-2rem))] max-h-[70vh] overflow-hidden bg-black/95 backdrop-blur-lg border-[#9ECA83]/25 shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 w-px h-3 bg-[#9ECA83]/35"></div>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-center">
                        <Badge
                          className={`px-2 text-xs ${getStatusStyles(
                            item.status
                          )}`}
                        >
                          {item.status === "completed"
                            ? "COMPLETE"
                            : item.status === "in-progress"
                            ? "IN PROGRESS"
                            : "PENDING"}
                        </Badge>
                        <span className="text-xs font-mono text-white/50">
                          {item.date}
                        </span>
                      </div>
                      <CardTitle className="text-base mt-2 text-white">
                        {item.title}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="text-xs text-white/80 max-h-[56vh] overflow-auto">
                      <p>{item.content}</p>

                      {item.relatedIds.length > 0 && (
                        <div className="mt-4 pt-3 border-t border-white/10">
                          <div className="flex items-center mb-2">
                            <Link size={10} className="text-white/70 mr-1" />
                            <h4 className="text-xs uppercase tracking-wider font-medium text-white/70">
                              Connected Nodes
                            </h4>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {item.relatedIds.map((relatedId) => {
                              const relatedItem = timelineData.find(
                                (i) => i.id === relatedId
                              );
                              return (
                                <Button
                                  key={relatedId}
                                  variant="outline"
                                  size="sm"
                                  className="flex items-center h-7 px-3 py-0 text-xs rounded-sm border-[#9ECA83]/35 bg-transparent hover:bg-[#74C044]/10 text-white/85 hover:text-white transition-all"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleItem(relatedId);
                                  }}
                                >
                                  {relatedItem?.title}
                                  <ArrowRight
                                    size={8}
                                    className="ml-1 text-white/60"
                                  />
                                </Button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
