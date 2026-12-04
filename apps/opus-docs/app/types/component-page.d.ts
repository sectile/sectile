import "#app";
import "vue-router";

declare module "#app" {
  interface PageMeta {
    componentParts?: readonly string[];
    rendersComponentReference?: boolean;
    layoutPreview?: boolean;
  }
}

declare module "vue-router" {
  interface RouteMeta {
    componentParts?: readonly string[];
    rendersComponentReference?: boolean;
    layoutPreview?: boolean;
  }
}
