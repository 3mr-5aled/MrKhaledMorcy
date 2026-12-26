"use client";

import { useEffect, useRef, useState } from "react";

interface ImageEditorProps {
  imageUrl: string;
  onSave: (editedImageBlob: Blob) => void;
  onCancel: () => void;
}

const MIN_CROP_SIZE = 5;

export default function ImageEditor({
  imageUrl,
  onSave,
  onCancel,
}: ImageEditorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [canvasDim, setCanvasDim] = useState(400);
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [crop, setCrop] = useState<{
    x: number;
    y: number;
    width: number;
    height: number;
  } | null>(null);
  const [isCropping, setIsCropping] = useState(false);
  const [cropStart, setCropStart] = useState<{ x: number; y: number } | null>(
    null,
  );

  // Load image
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setImage(img);
    };
    img.src = imageUrl;
  }, [imageUrl]);

  // Draw clean image on canvas (crop rectangle is rendered as a CSS overlay, never baked into pixels)
  useEffect(() => {
    if (!image || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const maxSize = Math.max(
      240,
      Math.round(Math.min(window.innerWidth * 0.5, window.innerHeight * 0.5)),
    );
    canvas.width = maxSize;
    canvas.height = maxSize;
    setCanvasDim(maxSize);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();

    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.scale(zoom, zoom);

    const aspectRatio = image.width / image.height;
    let drawWidth = canvas.width;
    let drawHeight = canvas.height;

    if (aspectRatio > 1) {
      drawHeight = canvas.width / aspectRatio;
    } else {
      drawWidth = canvas.height * aspectRatio;
    }

    ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    ctx.drawImage(
      image,
      -drawWidth / 2,
      -drawHeight / 2,
      drawWidth,
      drawHeight,
    );

    ctx.restore();
  }, [image, rotation, zoom, brightness, contrast]);

  const toCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = Math.min(
      canvas.width,
      Math.max(0, (e.clientX - rect.left) * scaleX),
    );
    const y = Math.min(
      canvas.height,
      Math.max(0, (e.clientY - rect.top) * scaleY),
    );
    return { x, y };
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const point = toCanvasCoords(e);
    if (!point) return;
    setIsCropping(true);
    setCropStart(point);
    setCrop(null);
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isCropping || !cropStart) return;
    const point = toCanvasCoords(e);
    if (!point) return;

    setCrop({
      x: Math.min(cropStart.x, point.x),
      y: Math.min(cropStart.y, point.y),
      width: Math.abs(point.x - cropStart.x),
      height: Math.abs(point.y - cropStart.y),
    });
  };

  const handleMouseUp = () => {
    setIsCropping(false);
    setCrop((prev) =>
      prev && prev.width >= MIN_CROP_SIZE && prev.height >= MIN_CROP_SIZE
        ? prev
        : null,
    );
  };

  const applyCrop = () => {
    if (
      !crop ||
      crop.width < MIN_CROP_SIZE ||
      crop.height < MIN_CROP_SIZE ||
      !canvasRef.current
    ) {
      setCrop(null);
      return;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const sx = Math.max(0, Math.floor(crop.x));
    const sy = Math.max(0, Math.floor(crop.y));
    const sw = Math.min(canvas.width - sx, Math.floor(crop.width));
    const sh = Math.min(canvas.height - sy, Math.floor(crop.height));
    if (sw < MIN_CROP_SIZE || sh < MIN_CROP_SIZE) {
      setCrop(null);
      return;
    }

    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d");
    if (!tempCtx) return;

    tempCanvas.width = sw;
    tempCanvas.height = sh;

    const imageData = ctx.getImageData(sx, sy, sw, sh);
    tempCtx.putImageData(imageData, 0, 0);

    // Reset ALL baked transforms (rotation/brightness/contrast/zoom) so they are not applied twice
    const croppedImg = new Image();
    croppedImg.onload = () => {
      setImage(croppedImg);
      setCrop(null);
      setRotation(0);
      setZoom(1);
      setBrightness(100);
      setContrast(100);
    };
    croppedImg.src = tempCanvas.toDataURL();
  };

  const resetCrop = () => {
    setCrop(null);
  };

  const rotateImage = (degrees: number) => {
    setRotation((prev) => (prev + degrees) % 360);
  };

  const resetAll = () => {
    setRotation(0);
    setZoom(1);
    setBrightness(100);
    setContrast(100);
    setCrop(null);
  };

  const handleSave = () => {
    if (!canvasRef.current) return;

    canvasRef.current.toBlob(
      (blob) => {
        if (blob) {
          onSave(blob);
        }
      },
      "image/jpeg",
      0.9,
    );
  };

  const hasValidCrop =
    Boolean(crop) &&
    (crop?.width ?? 0) >= MIN_CROP_SIZE &&
    (crop?.height ?? 0) >= MIN_CROP_SIZE;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
      <div className="w-full max-w-2xl my-4 rounded-lg bg-white p-4 max-h-[90vh] overflow-y-auto">
        <h3 className="mb-3 text-lg font-bold text-gray-900">تعديل الصورة</h3>

        {/* Canvas + Separate CSS Crop Overlay */}
        <div className="mb-3 flex justify-center">
          <div className="relative inline-block max-w-full">
            <canvas
              ref={canvasRef}
              className="cursor-crosshair border-2 border-gray-300 rounded max-w-full h-auto block"
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
            />
            {crop && canvasDim > 0 && (
              <div
                className="pointer-events-none absolute border-2 border-dashed border-blue-500 bg-blue-500/10"
                style={{
                  left: `${(crop.x / canvasDim) * 100}%`,
                  top: `${(crop.y / canvasDim) * 100}%`,
                  width: `${(crop.width / canvasDim) * 100}%`,
                  height: `${(crop.height / canvasDim) * 100}%`,
                }}
              />
            )}
          </div>
        </div>

        {/* Controls */}
        <div className="space-y-4">
          {/* Rotation */}
          <div className="flex items-center gap-4">
            <label className="w-24 text-sm font-medium text-gray-700">
              التدوير:
            </label>
            <button
              type="button"
              onClick={() => rotateImage(-90)}
              className="rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
            >
              ↶ 90°
            </button>
            <button
              type="button"
              onClick={() => rotateImage(90)}
              className="rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
            >
              ↷ 90°
            </button>
            <span className="text-sm text-gray-600">{rotation}°</span>
          </div>

          {/* Zoom */}
          <div className="flex items-center gap-4">
            <label className="w-24 text-sm font-medium text-gray-700">
              التكبير:
            </label>
            <input
              type="range"
              min="0.5"
              max="3"
              step="0.1"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="flex-1"
            />
            <span className="w-16 text-sm text-gray-600">
              {zoom.toFixed(1)}x
            </span>
          </div>

          {/* Brightness */}
          <div className="flex items-center gap-4">
            <label className="w-24 text-sm font-medium text-gray-700">
              السطوع:
            </label>
            <input
              type="range"
              min="50"
              max="150"
              value={brightness}
              onChange={(e) => setBrightness(parseInt(e.target.value, 10))}
              className="flex-1"
            />
            <span className="w-16 text-sm text-gray-600">{brightness}%</span>
          </div>

          {/* Contrast */}
          <div className="flex items-center gap-4">
            <label className="w-24 text-sm font-medium text-gray-700">
              التباين:
            </label>
            <input
              type="range"
              min="50"
              max="150"
              value={contrast}
              onChange={(e) => setContrast(parseInt(e.target.value, 10))}
              className="flex-1"
            />
            <span className="w-16 text-sm text-gray-600">{contrast}%</span>
          </div>

          {/* Crop controls */}
          {hasValidCrop && (
            <div className="flex items-center gap-4">
              <label className="w-24 text-sm font-medium text-gray-700">
                القص:
              </label>
              <button
                type="button"
                onClick={applyCrop}
                className="rounded bg-green-500 px-4 py-2 text-white hover:bg-green-600"
              >
                تطبيق القص
              </button>
              <button
                type="button"
                onClick={resetCrop}
                className="rounded bg-gray-500 px-4 py-2 text-white hover:bg-gray-600"
              >
                إلغاء القص
              </button>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={resetAll}
            className="rounded bg-gray-500 px-4 py-2 text-white hover:bg-gray-600"
          >
            إعادة تعيين
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded bg-gray-500 px-4 py-2 text-white hover:bg-gray-600"
          >
            إلغاء
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded bg-blue-500 px-4 py-2 text-white hover:bg-blue-600"
          >
            حفظ
          </button>
        </div>
      </div>
    </div>
  );
}
