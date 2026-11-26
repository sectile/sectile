import "#app";
import "vue-router";

declare module "#app" {
  interface PageMeta {
    componentParts?: readonly string[];
    layoutPreview?: boolean;
  }
}

declare module "vue-router" {
  interface RouteMeta {
    componentParts?: readonly string[];
    layoutPreview?: boolean;
  }
}
