import { Search } from "lucide-react";
import type { FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MAX_REQUEST_SEARCH_LENGTH, requestStatuses, type RequestStatus } from "@/lib/requests";
import { statuses } from "../request-statuses";

type Props = {
  search: string;
  status?: RequestStatus;
  onSearch: (value: string) => void;
  onStatusChange: (value?: RequestStatus) => void;
};

export function RequestsToolbar({ search, status, onSearch, onStatusChange }: Props) {
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch(String(new FormData(event.currentTarget).get("q") ?? ""));
  }

  return (
    <div className="flex flex-wrap items-center gap-2 border-b p-4">
      <form onSubmit={handleSearch} className="flex min-w-0 flex-1 items-center gap-2 sm:max-w-sm">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input key={search} name="q" defaultValue={search} maxLength={MAX_REQUEST_SEARCH_LENGTH}
            aria-label="Search requests" placeholder="Search ID, customer, provider…" className="pl-8" />
        </div>
        <Button type="submit" size="sm" variant="outline">Search</Button>
      </form>
      <Select value={status ?? "all"} onValueChange={(value) => onStatusChange(value === "all" ? undefined : value as RequestStatus)}>
        <SelectTrigger aria-label="Filter by status"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {requestStatuses.map((key) => <SelectItem key={key} value={key}>{statuses[key].label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
