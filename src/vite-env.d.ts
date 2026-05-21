/// <reference types="vite/client" />

declare module "imagetracerjs" {
  export interface TracerOptions {
    ltres?: number;
    qtres?: number;
    pathomit?: number;
    rightangleenhance?: boolean;
    colorsampling?: 0 | 1 | 2;
    numberofcolors?: number;
    mincolorratio?: number;
    colorquantcycles?: number;
    layering?: 0 | 1;
    strokewidth?: number;
    linefilter?: boolean;
    scale?: number;
    roundcoords?: number;
    viewbox?: boolean;
    desc?: boolean;
    blurradius?: number;
    blurdelta?: number;
    pal?: Array<{ r: number; g: number; b: number; a: number }>;
  }

  export interface ImageTracerInstance {
    imagedataToSVG(imageData: ImageData, options?: TracerOptions | string): string;
    imageToSVG(
      url: string,
      callback: (svg: string) => void,
      options?: TracerOptions | string,
    ): void;
    appendSVGString(svg: string, parentId: string): void;
  }

  const ImageTracer: ImageTracerInstance;
  export default ImageTracer;
}
