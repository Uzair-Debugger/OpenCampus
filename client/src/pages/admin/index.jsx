import { useContext, useEffect, useState } from "react";
import { AuthContext } from "@/context/auth-context";
import { fetchAdminDashboardService, fetchAdminUsersService, updateAdminUserService } from "@/services";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";

function AdminPage() {
  const { resetCredentials } = useContext(AuthContext);
  const [dashboard, setDashboard] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");

  async function load() {
    const [stats, userData] = await Promise.all([
      fetchAdminDashboardService(),
      fetchAdminUsersService(1, search)
    ]);
    if (stats.success) setDashboard(stats.data);
    if (userData.success) setUsers(userData.data.items);
  }

  async function updateUser(id, payload) {
    const response = await updateAdminUserService(id, payload);
    if (response.success) load();
  }

  useEffect(() => { load(); }, []);

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Administration</p>
            <h1 className="text-3xl font-bold">Platform control center</h1>
          </div>
          <Button variant="outline" onClick={() => { resetCredentials(); sessionStorage.clear(); }}>Log out</Button>
        </div>
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[["Courses", dashboard?.courseCount], ["Orders", dashboard?.orderCount], ["Revenue", `$${dashboard?.revenue || 0}`], ["Users", dashboard?.roleCounts?.reduce((n, r) => n + r.count, 0)]].map(([label, value]) => (
            <Card key={label}><CardHeader><CardTitle className="text-sm text-slate-500">{label}</CardTitle></CardHeader><CardContent><p className="text-2xl font-bold">{value ?? "-"}</p></CardContent></Card>
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>User management</CardTitle>
            <div className="mt-3 flex gap-2">
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search users" />
              <Button onClick={load}>Search</Button>
            </div>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader>
              <TableBody>{users.map((user) => (
                <TableRow key={user._id}>
                  <TableCell>{user.userName}</TableCell><TableCell>{user.userEmail}</TableCell>
                  <TableCell><select className="rounded border px-2 py-1" value={user.role} onChange={(event) => updateUser(user._id, { role: event.target.value })}><option value="student">Student</option><option value="instructor">Instructor</option><option value="admin">Admin</option></select></TableCell>
                  <TableCell>{user.isActive ? "Active" : "Disabled"}</TableCell>
                  <TableCell><Button size="sm" variant="outline" onClick={() => updateUser(user._id, { isActive: !user.isActive })}>{user.isActive ? "Disable" : "Enable"}</Button></TableCell>
                </TableRow>
              ))}</TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default AdminPage;
