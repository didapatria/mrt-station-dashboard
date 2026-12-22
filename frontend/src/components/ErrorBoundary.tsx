import { Component, type ReactNode } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import i18n from "@/i18n";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex items-center justify-center min-h-100 p-6">
          <Card className="max-w-md w-full">
            <CardContent className="pt-6 text-center">
              <div className="h-14 w-14 rounded-2xl bg-destructive/10 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="h-7 w-7 text-destructive" />
              </div>
              <h2 className="text-lg font-semibold mb-1">
                {i18n.t("errors.crashTitle")}
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                {this.state.error?.message || i18n.t("errors.crashDescription")}
              </p>
              <Button
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  window.location.reload();
                }}
                size="sm"
              >
                <RefreshCw className="h-3.5 w-3.5 mr-2" />
                {i18n.t("errors.reload")}
              </Button>
            </CardContent>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
