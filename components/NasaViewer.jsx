"use client";
import { useEffect, useRef, useState } from "react";

export default function NasaViewer() {
  const viewerRef = useRef(null);
  const osdRef = useRef(null);
  const [annotations, setAnnotations] = useState([]);
  const [selectedAnnotation, setSelectedAnnotation] = useState(null);

  const annotationsRef = useRef([]);
  useEffect(() => {
    annotationsRef.current = annotations;
  }, [annotations]);

  function editAnnotation(id, newLabel) {
    setAnnotations((prev) =>
      prev.map((a) => (a.id === id ? { ...a, label: newLabel } : a))
    );
    if (selectedAnnotation && selectedAnnotation.id === id) {
      setSelectedAnnotation((s) => ({ ...s, label: newLabel }));
    }
  }

  function deleteAnnotation(id) {
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (selectedAnnotation && selectedAnnotation.id === id) setSelectedAnnotation(null);
  }

  //Initialize O.S
  useEffect(() => {
    if (!viewerRef.current || osdRef.current) return;

    let cancelled = false;

    import("openseadragon").then((mod) => {
      if (cancelled) return;
      const OpenSeadragon = mod.default || mod;
      window.OpenSeadragon = OpenSeadragon;

      osdRef.current = OpenSeadragon({
        element: viewerRef.current,
        prefixUrl: "https://openseadragon.github.io/openseadragon/images/",
        tileSources: { type: "image", url: "/M31_small.jpg" },
        showNavigator: true,
        visibilityRatio: 1,
        minZoomLevel: 1,
      });

      osdRef.current.addHandler("open", () => {
        console.log("✅ Image loaded correctly");
        try { osdRef.current.viewport.goHome(true); } catch (e) {}
      });

      //drag and click detection
      let clickTime = 0;
      let clickPos = null;

      osdRef.current.addHandler("canvas-press", (evt) => {
        clickTime = Date.now();
        clickPos = evt.position;
      });

      osdRef.current.addHandler("canvas-release", (evt) => {
        const elapsed = Date.now() - clickTime;
        const dx = Math.abs(evt.position.x - clickPos.x);
        const dy = Math.abs(evt.position.y - clickPos.y);
        if (dx > 10 || dy > 10 || elapsed > 250) return; 

        const viewer = osdRef.current;
        const viewportPoint = viewer.viewport.pointFromPixel(evt.position);

        const hitThreshold = 0.02; 
        const nearby = annotationsRef.current.find(
          (a) =>
            Math.abs(a.x - viewportPoint.x) < hitThreshold &&
            Math.abs(a.y - viewportPoint.y) < hitThreshold
        );

        if (nearby) {
          setSelectedAnnotation(nearby);
          return; //select feature
        }

        //new annotation created
        const label = prompt("Enter label for this point:");
        if (!label) return;

        const ann = {
          id: Date.now(),
          x: viewportPoint.x,
          y: viewportPoint.y,
          label,
        };

        setAnnotations((prev) => [...prev, ann]);
        setSelectedAnnotation(ann);
        console.log("🟢 Added annotation:", ann);
      });
    });

    return () => {
      cancelled = true;
      if (osdRef.current) {
        try { osdRef.current.destroy(); } catch (e) {}
        osdRef.current = null;
      }
    };
  }, []);

  //Draw annotations
  useEffect(() => {
    if (!osdRef.current) return;
    const viewer = osdRef.current;
    viewer.clearOverlays();

    annotations.forEach((ann) => {
      //dot feature
      const dot = document.createElement("div");
      dot.style.width = "16px";
      dot.style.height = "16px";
      dot.style.background = selectedAnnotation?.id === ann.id ? "cyan" : "red";
      dot.style.border = "2px solid white";
      dot.style.borderRadius = "50%";
      dot.style.boxShadow = "0 0 6px rgba(0,0,0,0.6)";
      dot.style.transform = "translate(-50%, -50%)";
      dot.style.cursor = "pointer";
      dot.style.pointerEvents = "auto";

      dot.addEventListener("click", (e) => {
        e.stopPropagation();
        setSelectedAnnotation(ann);
      });

      viewer.addOverlay({
        element: dot,
        location: new window.OpenSeadragon.Point(ann.x, ann.y),
        placement: window.OpenSeadragon.Placement.CENTER,
      });

      //lable feature
      const label = document.createElement("div");
      label.textContent = ann.label;
      label.style.background = "rgba(255, 235, 59, 0.98)";
      label.style.color = "#000";
      label.style.padding = "3px 6px";
      label.style.borderRadius = "6px";
      label.style.border = "1px solid rgba(0,0,0,0.6)";
      label.style.fontSize = "13px";
      label.style.transform = "translate(10px, -10px)";
      label.style.pointerEvents = "none";

      viewer.addOverlay({
        element: label,
        location: new window.OpenSeadragon.Point(ann.x, ann.y),
        placement: window.OpenSeadragon.Placement.RIGHT,
      });
    });
  }, [annotations, selectedAnnotation]);

  return (
    <div style={{ position: "relative", width: "100vw", height: "100vh", background: "#000" }}>
      
      <div ref={viewerRef} id="nasa-viewer" style={{ position: "absolute", inset: 0, zIndex: 1 }} />

      <div
        style={{
          position: "absolute",
          right: 24,
          top: "50%",
          transform: "translateY(-50%)",
          zIndex: 9999,
          pointerEvents: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            width: 200,
            background: "rgba(17,24,39,0.85)",
            color: "white",
            borderRadius: 10,
            boxShadow: "0 8px 30px rgba(0,0,0,0.6)",
            overflow: "hidden",
            backdropFilter: "blur(6px)",
          }}
        >
          <div style={{ padding: "10px 12px", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            <div style={{ fontWeight: 600 }}>🧰 Tools</div>
            <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 6 }}>Click a dot to select an annotation</div>
          </div>

          <div style={{ padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={{ minHeight: 36 }}>
              {selectedAnnotation ? (
                <div style={{ fontSize: 13, color: "#fff", fontWeight: 600 }}>{selectedAnnotation.label}</div>
              ) : (
                <div style={{ color: "#94a3b8", fontSize: 13 }}>No selection</div>
              )}
            </div>

            <button
              onClick={() => {
                if (!selectedAnnotation) return alert("Select an annotation first");
                const newLabel = prompt("Enter new label:", selectedAnnotation.label);
                if (newLabel) editAnnotation(selectedAnnotation.id, newLabel);
              }}
              style={{
                width: "100%",
                padding: "8px 10px",
                background: "#fbbf24",
                color: "#000",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              ✏️ Edit
            </button>

            <button
              onClick={() => {
                if (!selectedAnnotation) return alert("Select an annotation first");
                const ok = confirm(`Delete "${selectedAnnotation.label}"?`);
                if (ok) deleteAnnotation(selectedAnnotation.id);
              }}
              style={{
                width: "100%",
                padding: "8px 10px",
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              🗑 Remove
            </button>

            <button
              onClick={() => setSelectedAnnotation(null)}
              style={{
                width: "100%",
                padding: "8px 10px",
                background: "#111827",
                color: "#cbd5e1",
                border: "1px solid rgba(255,255,255,0.04)",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              ❌ Deselect
            </button>
          </div>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 500,
          top: 12,
          zIndex: 9999,
          background: "rgba(0,0,0,0.6)",
          color: "#fff",
          padding: "6px 10px",
          borderRadius: 8,
          fontSize: 13,
        }}
      >
        Click anywhere to add a label ✨
      </div>
    </div>
  );
}
