// Reusable MockupExporter for both 3D Garment Studio and Merch Studio.
// Captures pure rendered compositions directly from the WebGL/2D canvas (never website chrome).

export class MockupExporter {
  static downloadCanvasPng(canvas, filename = 'mockup.png') {
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = filename;
    link.click();
  }

  static export3DView(viewer, viewPreset, filename) {
    if (!viewer) return;
    if (viewPreset && viewPreset !== 'current') {
      const savedPos = viewer.camera.position.clone();
      const savedTarget = viewer.cameraControls.controls.target.clone();
      viewer.cameraControls.snapToPreset(viewPreset);
      viewer.renderOnce();
      MockupExporter.downloadCanvasPng(viewer.renderer.domElement, filename);
      viewer.camera.position.copy(savedPos);
      viewer.cameraControls.controls.target.copy(savedTarget);
      viewer.cameraControls.controls.update();
      viewer.renderOnce();
    } else {
      viewer.renderOnce();
      MockupExporter.downloadCanvasPng(viewer.renderer.domElement, filename);
    }
  }
}
